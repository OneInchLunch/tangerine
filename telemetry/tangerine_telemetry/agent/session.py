"""Validate the browser's administrator session for the telemetry agent.

The agent has no accounts of its own. It asks Pulp (session mode) or the SSO
gateway (gateway mode) whether the forwarded browser session belongs to a
superuser/maintainer before accepting a consent change.
"""

from __future__ import annotations

import hashlib
import logging
import time
from typing import Any

import httpx
from fastapi import Request

from ..settings import AgentSettings

LOG = logging.getLogger(__name__)


class SessionValidator:
    def __init__(self, settings: AgentSettings) -> None:
        self.settings = settings
        self._owns_client = True
        self.client = httpx.AsyncClient(
            timeout=settings.request_timeout_seconds,
            follow_redirects=False,
        )
        self._cache: dict[str, tuple[float, bool]] = {}

    async def is_admin(self, request: Request) -> bool:
        if not self.settings.require_session:
            return True

        pulp_cookie = request.cookies.get("sessionid", "")
        gateway_cookie = request.cookies.get("__Host-tg_session") or request.cookies.get(
            "tg_session"
        )
        if not pulp_cookie and not gateway_cookie:
            return False

        key = hashlib.sha256(
            f"{pulp_cookie}|{gateway_cookie}".encode("utf-8")
        ).hexdigest()
        now = time.monotonic()
        cached = self._cache.get(key)
        if cached and cached[0] > now:
            return cached[1]

        allowed = False
        if pulp_cookie:
            allowed = await self._pulp_admin(pulp_cookie)
        if not allowed and gateway_cookie and self.settings.gateway_url:
            allowed = await self._gateway_admin(gateway_cookie)

        if len(self._cache) > 512:
            self._cache.clear()
        self._cache[key] = (
            now + max(5, self.settings.session_cache_seconds),
            allowed,
        )
        return allowed

    async def _pulp_admin(self, cookie: str) -> bool:
        if not self.settings.pulp_url:
            return False
        cookies = {"sessionid": cookie}
        login_url = f"{self.settings.pulp_url}{self.settings.pulp_api_path}login/"
        try:
            response = await self.client.get(
                login_url, cookies=cookies, headers={"Accept": "application/json"}
            )
            if response.status_code != 200:
                return False
            data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            LOG.info("Pulp session check failed: %s", exc)
            return False

        href = data.get("pulp_href")
        if not isinstance(href, str) or not href:
            return False
        user_url = href if href.startswith("http") else self.settings.pulp_url + href
        try:
            user_response = await self.client.get(
                user_url, cookies=cookies, headers={"Accept": "application/json"}
            )
            if user_response.status_code != 200:
                return False
            user: dict[str, Any] = user_response.json()
        except (httpx.HTTPError, ValueError) as exc:
            LOG.info("Pulp user lookup failed: %s", exc)
            return False
        return bool(user.get("is_superuser") or user.get("is_staff"))

    async def _gateway_admin(self, cookie: str) -> bool:
        url = f"{self.settings.gateway_url}{self.settings.gateway_base_path}session"
        for name in ("__Host-tg_session", "tg_session"):
            try:
                response = await self.client.get(
                    url,
                    cookies={name: cookie},
                    headers={"Accept": "application/json"},
                )
            except httpx.HTTPError as exc:
                LOG.info("gateway session check failed: %s", exc)
                return False
            if response.status_code != 200:
                continue
            try:
                data: dict[str, Any] = response.json()
            except ValueError:
                continue
            capabilities = data.get("capabilities") or {}
            return bool(
                data.get("isSuperuser")
                or data.get("is_superuser")
                or capabilities.get("manageSso")
            )
        return False

    async def close(self) -> None:
        if self._owns_client:
            await self.client.aclose()
