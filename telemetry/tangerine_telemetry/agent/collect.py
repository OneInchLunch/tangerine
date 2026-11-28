"""Collect the anonymous heartbeat snapshot."""

from __future__ import annotations

import logging
import platform
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

import httpx

from ..schema import (
    ConsentState,
    DeploymentInfo,
    HeartbeatPayload,
    PluginInfo,
    PulpInfo,
    TangerineInfo,
)
from ..settings import AgentSettings
from .state import State

LOG = logging.getLogger(__name__)


async def collect(
    settings: AgentSettings,
    state: State,
    *,
    client: httpx.AsyncClient | None = None,
    preview: bool = False,
) -> HeartbeatPayload:
    consent_at = state.get("consent_at") or datetime.now(timezone.utc).isoformat()
    consent_version = settings.consent_version if preview else state.consent_version
    if preview:
        consent_at = datetime.now(timezone.utc).isoformat()
    if not preview and (not state.get("consent_at") or not consent_version):
        raise RuntimeError("telemetry consent is not recorded")

    pulp = await _pulp_info(settings, client)
    return HeartbeatPayload(
        instance_id=UUID(state.instance_id),
        environment=settings.environment,
        tangerine=TangerineInfo(
            version=settings.version,
            chart_version=settings.chart_version,
            build=settings.build,
        ),
        deployment=DeploymentInfo(
            mode=settings.deployment_mode,
            kubernetes=settings.kubernetes,
            auth_mode=settings.auth_mode,
            gateway_enabled=settings.gateway_enabled,
            replicas=settings.replicas,
            os=platform.system().lower()[:32],
            arch=platform.machine().lower()[:32],
        ),
        pulp=pulp,
        consent=ConsentState(
            version=consent_version,
            granted_at=datetime.fromisoformat(consent_at),
        ),
        sent_at=datetime.now(timezone.utc),
    )


async def _pulp_info(
    settings: AgentSettings, client: httpx.AsyncClient | None = None
) -> PulpInfo | None:
    if not settings.pulp_url:
        return None
    url = f"{settings.pulp_url}{settings.pulp_api_path}status/"
    owns_client = client is None
    client = client or httpx.AsyncClient(
        timeout=settings.request_timeout_seconds, follow_redirects=False
    )
    try:
        response = await client.get(url, headers={"Accept": "application/json"})
        if response.status_code != 200:
            LOG.info("Pulp status returned %s; omitting Pulp fields", response.status_code)
            return None
        data = response.json()
        if not isinstance(data, dict):
            return None
    except (httpx.HTTPError, ValueError) as exc:
        LOG.info("Pulp status unavailable (%s); omitting Pulp fields", exc)
        return None
    finally:
        if owns_client:
            await client.aclose()

    versions = data.get("versions") or []
    core_version: str | None = None
    plugins: list[PluginInfo] = []
    for item in versions:
        if not isinstance(item, dict):
            continue
        component = str(item.get("component") or "").strip()
        version = str(item.get("version") or "").strip()
        if not component or not version:
            continue
        if component in {"core", "pulpcore"}:
            core_version = version[:64]
            continue
        plugins.append(PluginInfo(name=component[:64], version=version[:64]))
    plugins.sort(key=lambda plugin: plugin.name)
    domain_enabled = data.get("domain_enabled")
    return PulpInfo(
        core_version=core_version,
        plugins=plugins,
        domain_enabled=domain_enabled if isinstance(domain_enabled, bool) else None,
    )
