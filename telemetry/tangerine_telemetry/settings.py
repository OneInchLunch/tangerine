"""Environment configuration for the in-cluster telemetry agent."""

from __future__ import annotations

import os
from dataclasses import dataclass

from .schema import CONSENT_VERSION

ENV_PREFIX = "TANGERINE_TELEMETRY_"


def _text(name: str, default: str, *, required: bool = False) -> str:
    raw = os.environ.get(ENV_PREFIX + name)
    value = (raw if raw is not None else default).strip()
    if required and not value:
        raise RuntimeError(f"{ENV_PREFIX}{name} is required")
    return value


def _bool(name: str, default: bool) -> bool:
    raw = os.environ.get(ENV_PREFIX + name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _int(name: str, default: int) -> int:
    raw = os.environ.get(ENV_PREFIX + name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _float(name: str, default: float) -> float:
    raw = os.environ.get(ENV_PREFIX + name)
    if raw is None or not raw.strip():
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _bind(value: str) -> tuple[str, int]:
    host, separator, port = value.rpartition(":")
    if not separator:
        return "0.0.0.0", int(value)
    return host or "0.0.0.0", int(port)


def _api_path(name: str, default: str) -> str:
    raw = _text(name, default).strip("/")
    return f"/{raw}/" if raw else "/"


@dataclass(frozen=True)
class AgentSettings:
    mode: str
    endpoint: str
    environment: str
    consent_version: str = CONSENT_VERSION
    data_dir: str = "/data"
    version: str = "dev"
    chart_version: str = "dev"
    build: str = ""
    auth_mode: str = "session"
    gateway_enabled: bool = False
    deployment_mode: str = "helm"
    kubernetes: bool = True
    replicas: int = 1
    pulp_url: str = ""
    pulp_api_path: str = "/pulp/api/v3/"
    privacy_url: str = ""
    heartbeat_interval_seconds: int = 24 * 60 * 60
    request_timeout_seconds: float = 10.0
    gateway_url: str = ""
    gateway_base_path: str = "/sso/"
    external_base_url: str = ""
    require_session: bool = True
    session_cache_seconds: int = 30
    services_enabled: bool = False
    services_namespace: str = ""
    services_label_selector: str = "app.kubernetes.io/part-of=pulp"
    services_operator_label_selector: str = "app.kubernetes.io/name=pulp-operator"
    host: str = "0.0.0.0"
    port: int = 8080
    log_level: str = "INFO"

    @classmethod
    def load(cls) -> "AgentSettings":
        mode = _text("MODE", "disabled").lower()
        if mode not in {"prompt", "disabled"}:
            raise RuntimeError(f"{ENV_PREFIX}MODE must be prompt or disabled")
        endpoint = _text("ENDPOINT", "").rstrip("/")
        if mode != "disabled" and not endpoint:
            raise RuntimeError(
                f"{ENV_PREFIX}ENDPOINT is required when telemetry mode is prompt"
            )
        environment = _text("ENVIRONMENT", "dev").lower()
        if environment not in {"dev", "prod"}:
            raise RuntimeError(f"{ENV_PREFIX}ENVIRONMENT must be dev or prod")
        auth_mode = _text("AUTH_MODE", "session").lower()
        if auth_mode not in {"session", "external", "gateway"}:
            auth_mode = "session"
        deployment_mode = _text(
            "DEPLOYMENT_MODE", "helm" if _bool("KUBERNETES", True) else "other"
        ).lower()
        if deployment_mode not in {"helm", "compose", "other"}:
            deployment_mode = "other"
        host, port = _bind(_text("BIND", "0.0.0.0:8080"))
        return cls(
            mode=mode,
            endpoint=endpoint,
            environment=environment,
            consent_version=_text("CONSENT_VERSION", CONSENT_VERSION),
            data_dir=_text("DATA_DIR", "/data"),
            version=_text("VERSION", "dev"),
            chart_version=_text("CHART_VERSION", "dev"),
            build=_text("BUILD", ""),
            auth_mode=auth_mode,
            gateway_enabled=_bool("GATEWAY_ENABLED", False),
            deployment_mode=deployment_mode,
            kubernetes=_bool("KUBERNETES", True),
            replicas=_int("REPLICAS", 1),
            pulp_url=_text("PULP_URL", "").rstrip("/"),
            pulp_api_path=_api_path("PULP_API_PATH", "/pulp/api/v3/"),
            privacy_url=_text("PRIVACY_URL", ""),
            heartbeat_interval_seconds=_int(
                "HEARTBEAT_INTERVAL_SECONDS", 24 * 60 * 60
            ),
            request_timeout_seconds=_float("REQUEST_TIMEOUT_SECONDS", 10.0),
            gateway_url=_text("GATEWAY_URL", "").rstrip("/"),
            gateway_base_path=_api_path("GATEWAY_BASE_PATH", "/sso/"),
            external_base_url=_text("EXTERNAL_BASE_URL", "").rstrip("/"),
            require_session=_bool("REQUIRE_SESSION", True),
            session_cache_seconds=_int("SESSION_CACHE_SECONDS", 30),
            services_enabled=_bool("SERVICES_ENABLED", False),
            services_namespace=_text("SERVICES_NAMESPACE", "").strip("/"),
            services_label_selector=_text(
                "SERVICES_LABEL_SELECTOR", "app.kubernetes.io/part-of=pulp"
            ).strip(),
            services_operator_label_selector=_text(
                "SERVICES_OPERATOR_LABEL_SELECTOR", "app.kubernetes.io/name=pulp-operator"
            ).strip(),
            host=host,
            port=port,
            log_level=_text("LOG_LEVEL", "INFO").upper(),
        )
