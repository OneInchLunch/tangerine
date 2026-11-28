"""Send signed heartbeats to the public ingest service."""

from __future__ import annotations

import json
import logging
import random
import secrets
import time
from datetime import datetime, timezone
from typing import Any

import httpx

from ..schema import HeartbeatPayload
from ..security import sign
from ..settings import AgentSettings
from .collect import collect
from .state import State

LOG = logging.getLogger(__name__)


def _json_bytes(value: Any) -> bytes:
    return json.dumps(value, separators=(",", ":"), sort_keys=True).encode("utf-8")


def _parse_datetime(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


class Sender:
    def __init__(
        self,
        settings: AgentSettings,
        state: State,
        *,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.settings = settings
        self.state = state
        self._owns_client = client is None
        self.client = client or httpx.AsyncClient(
            timeout=settings.request_timeout_seconds,
            follow_redirects=False,
        )

    async def send(self, *, force: bool = False) -> dict[str, Any]:
        if self.state.consent != "granted":
            return {"status": "consent_required"}

        if not force:
            remaining = self.state.seconds_until_next_send()
            if remaining > 0:
                return {
                    "status": "scheduled",
                    "next_at": self.state.next_send_at(),
                }

        # Do not send under an outdated consent notice. The server enforces this
        # too, but checking first keeps a stale notice from consuming the
        # per-instance window.
        server_version = await self._server_consent()
        if server_version and server_version != self.settings.consent_version:
            self.state.mark_stale(True)
            return {
                "status": "consent_stale",
                "detail": "the telemetry notice changed; review it again",
            }

        payload = await collect(self.settings, self.state, client=self.client)
        payload_json = payload.as_json()
        self.state.queue_payload(payload_json)

        if not self.state.registered:
            return await self._register(payload, payload_json)
        return await self._heartbeat(payload, payload_json)

    async def send_now(self) -> dict[str, Any]:
        self.state.set_next_send_at(datetime.now(timezone.utc))
        return await self.send(force=True)

    async def delete_remote(self) -> dict[str, Any]:
        if not self.state.registered:
            self.state.reset()
            return {"status": "deleted"}

        body = b""
        timestamp = str(int(time.time()))
        nonce = secrets.token_hex(16)
        signature = sign(
            self.state.private_key, timestamp, nonce, body
        )
        headers = {
            "Accept": "application/json",
            "User-Agent": self._user_agent(),
            "X-Tangerine-Instance": self.state.instance_id,
            "X-Tangerine-Timestamp": timestamp,
            "X-Tangerine-Nonce": nonce,
            "X-Tangerine-Signature": signature,
        }
        try:
            response = await self.client.delete(
                self._url("v1/instance"), headers=headers
            )
        except httpx.HTTPError as exc:
            message = f"delete failed: {exc}"
            self.state.set_error(message)
            return {"status": "error", "detail": message}

        if response.status_code in {204, 404}:
            self.state.reset()
            return {"status": "deleted"}
        if response.status_code in {401, 403}:
            return {
                "status": "error",
                "detail": "ingest server rejected the instance key",
            }
        message = f"delete failed: HTTP {response.status_code}"
        self.state.set_error(message)
        return {"status": "error", "detail": message}

    # -- internals ---------------------------------------------------------

    async def _register(
        self, payload: HeartbeatPayload, payload_json: dict[str, Any]
    ) -> dict[str, Any]:
        body = _json_bytes(
            {
                "instance_id": self.state.instance_id,
                "public_key": self.state.public_key,
                "heartbeat": payload_json,
            }
        )
        headers = {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "User-Agent": self._user_agent(),
        }
        try:
            response = await self.client.post(
                self._url("v1/register"), content=body, headers=headers
            )
        except httpx.HTTPError as exc:
            return self._error(f"register failed: {exc}")

        if response.status_code in {200, 201}:
            return self._success(response)
        if response.status_code == 409:
            if "consent" in _detail(response):
                self.state.mark_stale(True)
                return self._error(
                    "telemetry consent notice changed; review it again",
                    retry_seconds=24 * 60 * 60,
                )
            return self._error(
                "ingest server has a different public key for this instance",
                retry_seconds=24 * 60 * 60,
            )
        if response.status_code == 429:
            return self._rate_limited(response)
        return self._error(f"register failed: HTTP {response.status_code}")

    async def _heartbeat(
        self, payload: HeartbeatPayload, payload_json: dict[str, Any]
    ) -> dict[str, Any]:
        body = _json_bytes(payload_json)
        timestamp = str(int(time.time()))
        nonce = secrets.token_hex(16)
        signature = sign(
            self.state.private_key, timestamp, nonce, body
        )
        headers = {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "User-Agent": self._user_agent(),
            "X-Tangerine-Instance": self.state.instance_id,
            "X-Tangerine-Timestamp": timestamp,
            "X-Tangerine-Nonce": nonce,
            "X-Tangerine-Signature": signature,
        }
        try:
            response = await self.client.post(
                self._url("v1/heartbeat"), content=body, headers=headers
            )
        except httpx.HTTPError as exc:
            return self._error(f"heartbeat failed: {exc}")

        if response.status_code == 200:
            return self._success(response)
        if response.status_code == 404:
            # The server lost the instance (for example a database restore).
            # Re-register with the same key and first heartbeat.
            self.state.set_registered(False)
            return await self._register(payload, payload_json)
        if response.status_code == 409:
            self.state.mark_stale(True)
            return self._error(
                "telemetry consent notice changed; review it again",
                retry_seconds=24 * 60 * 60,
            )
        if response.status_code == 429:
            return self._rate_limited(response)
        if response.status_code in {401, 403}:
            return self._error("ingest server rejected the heartbeat signature")
        return self._error(f"heartbeat failed: HTTP {response.status_code}")

    def _success(self, response: httpx.Response) -> dict[str, Any]:
        data = _response_json(response)
        server_consent = str(
            data.get("consent_version") or self.settings.consent_version
        )
        self.state.set_success(
            server_consent_version=server_consent,
            interval_seconds=max(60, self.settings.heartbeat_interval_seconds),
            jitter_seconds=random.randint(0, 3600),
        )
        return {"status": "sent"}

    def _rate_limited(self, response: httpx.Response) -> dict[str, Any]:
        data = _response_json(response)
        next_at = _parse_datetime(data.get("next_at"))
        if next_at is None:
            retry = _retry_after(response)
            next_at = datetime.fromtimestamp(
                time.time() + retry, tz=timezone.utc
            )
        self.state.set_next_send_at(next_at)
        self.state.set(
            "last_error",
            f"rate limited until {next_at.isoformat()}",
        )
        return {"status": "rate_limited", "next_at": next_at}

    def _error(
        self, message: str, *, retry_seconds: int = 60 * 60
    ) -> dict[str, Any]:
        LOG.warning("%s", message)
        self.state.set_error(message, retry_seconds=retry_seconds)
        return {"status": "error", "detail": message}

    def _url(self, path: str) -> str:
        return f"{self.settings.endpoint}/{path.lstrip('/')}"

    async def _server_consent(self) -> str | None:
        try:
            response = await self.client.get(
                self._url("v1/consent"),
                headers={"Accept": "application/json"},
            )
        except httpx.HTTPError:
            return None
        if response.status_code != 200:
            return None
        data = _response_json(response)
        version = data.get("version")
        return str(version) if version else None

    def _user_agent(self) -> str:
        return f"tangerine-telemetry/{self.settings.version}"

    async def close(self) -> None:
        if self._owns_client:
            await self.client.aclose()


def _response_json(response: httpx.Response) -> dict[str, Any]:
    try:
        value = response.json()
    except ValueError:
        return {}
    return value if isinstance(value, dict) else {}


def _detail(response: httpx.Response) -> str:
    detail = _response_json(response).get("detail", "")
    return str(detail) if detail else ""


def _retry_after(response: httpx.Response) -> int:
    raw = response.headers.get("retry-after", "")
    try:
        return max(1, int(raw))
    except ValueError:
        return 3600
