from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

import httpx
import pytest

from tangerine_telemetry.agent.sender import Sender
from tangerine_telemetry.agent.state import State
from tangerine_telemetry.schema import CONSENT_VERSION
from tangerine_telemetry.security import verify


def _client(handler) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


async def test_registration_then_signed_heartbeat(agent_settings, tmp_path):
    state = State(str(tmp_path))
    state.set_consent(True, CONSENT_VERSION)
    requests: list[tuple[str, bytes, dict[str, str]]] = []

    async def handler(request: httpx.Request) -> httpx.Response:
        body = await request.aread()
        requests.append((request.url.path, body, dict(request.headers)))
        if request.url.path == "/v1/consent":
            return httpx.Response(200, json={"version": CONSENT_VERSION})
        if request.url.path == "/v1/register":
            data = json.loads(body)
            assert data["public_key"] == state.public_key
            assert data["heartbeat"]["schema"] == 1
            return httpx.Response(
                201, json={"ok": True, "consent_version": CONSENT_VERSION}
            )
        if request.url.path == "/v1/heartbeat":
            assert verify(
                state.public_key,
                request.headers["x-tangerine-signature"],
                request.headers["x-tangerine-timestamp"],
                request.headers["x-tangerine-nonce"],
                body,
            )
            return httpx.Response(
                200, json={"ok": True, "consent_version": CONSENT_VERSION}
            )
        return httpx.Response(404)

    client = _client(handler)
    sender = Sender(agent_settings, state, client=client)
    try:
        result = await sender.send()
        assert result["status"] == "sent"
        assert state.registered
        assert state.queue_depth() == 0
        assert requests[0][0] == "/v1/consent"
        assert requests[1][0] == "/v1/register"

        state.set_next_send_at(datetime.now(timezone.utc) - timedelta(seconds=1))
        result = await sender.send()
        assert result["status"] == "sent"
        assert requests[-1][0] == "/v1/heartbeat"
    finally:
        await sender.close()
        await client.aclose()
        state.close()


async def test_rate_limit_is_scheduled(agent_settings, tmp_path):
    state = State(str(tmp_path))
    state.set_consent(True, CONSENT_VERSION)
    next_at = datetime.now(timezone.utc) + timedelta(hours=8)

    async def handler(request: httpx.Request) -> httpx.Response:
        await request.aread()
        return httpx.Response(
            429,
            json={"detail": "rate limited", "next_at": next_at.isoformat()},
            headers={"Retry-After": "28800"},
        )

    client = _client(handler)
    sender = Sender(agent_settings, state, client=client)
    try:
        result = await sender.send()
        assert result["status"] == "rate_limited"
        assert state.next_send_at() is not None
        assert state.next_send_at() >= next_at - timedelta(seconds=1)
        assert "rate limited" in state.get("last_error")
    finally:
        await sender.close()
        await client.aclose()
        state.close()


async def test_delete_resets_identity(agent_settings, tmp_path):
    state = State(str(tmp_path))
    state.set_consent(True, CONSENT_VERSION)
    original = state.instance_id

    async def handler(request: httpx.Request) -> httpx.Response:
        body = await request.aread()
        if request.url.path == "/v1/register":
            return httpx.Response(
                201, json={"ok": True, "consent_version": CONSENT_VERSION}
            )
        if request.url.path == "/v1/instance":
            assert verify(
                state.public_key,
                request.headers["x-tangerine-signature"],
                request.headers["x-tangerine-timestamp"],
                request.headers["x-tangerine-nonce"],
                body,
            )
            return httpx.Response(204)
        if request.url.path == "/v1/heartbeat":
            return httpx.Response(
                200, json={"ok": True, "consent_version": CONSENT_VERSION}
            )
        return httpx.Response(404)

    client = _client(handler)
    sender = Sender(agent_settings, state, client=client)
    try:
        await sender.send()
        result = await sender.delete_remote()
        assert result["status"] == "deleted"
        assert state.instance_id != original
        assert state.consent == "unknown"
    finally:
        await sender.close()
        await client.aclose()
        state.close()


async def test_outdated_consent_stops_the_send(agent_settings, tmp_path):
    state = State(str(tmp_path))
    state.set_consent(True, CONSENT_VERSION)

    async def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/consent":
            return httpx.Response(200, json={"version": "a-newer-notice"})
        return httpx.Response(500)

    client = _client(handler)
    sender = Sender(agent_settings, state, client=client)
    try:
        result = await sender.send()
        assert result["status"] == "consent_stale"
        assert state.consent == "stale"
    finally:
        await sender.close()
        await client.aclose()
        state.close()
