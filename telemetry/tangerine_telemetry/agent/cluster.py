"""Read-only Kubernetes pod and event view for the Pulp Services page."""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any

import httpx

from ..settings import AgentSettings

TOKEN_PATH = "/var/run/secrets/kubernetes.io/serviceaccount/token"
CA_PATH = "/var/run/secrets/kubernetes.io/serviceaccount/ca.crt"


class ClusterUnavailable(RuntimeError):
    """The agent cannot read the Kubernetes API."""


def _state(container_status: dict[str, Any]) -> str:
    state = container_status.get("state") or {}
    if "running" in state:
        return "Running"
    if "waiting" in state:
        reason = (state["waiting"] or {}).get("reason")
        return f"Waiting ({reason})" if reason else "Waiting"
    if "terminated" in state:
        terminated = state["terminated"] or {}
        reason = terminated.get("reason")
        return f"Terminated ({reason})" if reason else "Terminated"
    return "Unknown"


def _container(container: dict[str, Any]) -> dict[str, Any]:
    return {
        "name": container.get("name") or "",
        "image": container.get("image") or "",
        "ready": bool(container.get("ready")),
        "restarts": int(container.get("restartCount") or 0),
        "state": _state(container),
    }


def _condition(condition: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": condition.get("type") or "",
        "status": condition.get("status") or "",
        "reason": condition.get("reason") or "",
        "message": condition.get("message") or "",
        "lastTransitionTime": condition.get("lastTransitionTime"),
    }


def _event(event: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": event.get("type") or "",
        "reason": event.get("reason") or "",
        "message": event.get("message") or "",
        "count": int(event.get("count") or 1),
        "lastTimestamp": event.get("lastTimestamp") or event.get("eventTime"),
    }


class ClusterClient:
    def __init__(self, settings: AgentSettings) -> None:
        self.settings = settings
        self.enabled = settings.services_enabled
        self.namespace = settings.services_namespace
        host = os.environ.get("KUBERNETES_SERVICE_HOST", "").strip()
        port = os.environ.get("KUBERNETES_SERVICE_PORT", "443").strip() or "443"
        self.base_url = f"https://{host}:{port}" if host else ""
        self._client: httpx.AsyncClient | None = None

    def _client_for_request(self) -> httpx.AsyncClient:
        if self._client is not None:
            return self._client
        if not self.enabled:
            raise ClusterUnavailable("Pulp pod status is disabled by configuration")
        if not self.namespace:
            raise ClusterUnavailable("Pulp pod status has no namespace configured")
        if not self.base_url:
            raise ClusterUnavailable("Kubernetes service environment is unavailable")
        if not os.path.exists(CA_PATH):
            raise ClusterUnavailable("Kubernetes service-account CA is unavailable")
        self._client = httpx.AsyncClient(
            base_url=self.base_url,
            verify=CA_PATH,
            timeout=self.settings.request_timeout_seconds,
        )
        return self._client

    def _token(self) -> str:
        try:
            token = open(TOKEN_PATH, encoding="utf-8").read().strip()
        except OSError as exc:
            raise ClusterUnavailable("Kubernetes service-account token is unavailable") from exc
        if not token:
            raise ClusterUnavailable("Kubernetes service-account token is empty")
        return token

    async def _get(self, path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        client = self._client_for_request()
        try:
            response = await client.get(
                path,
                params=params,
                headers={"Authorization": f"Bearer {self._token()}", "Accept": "application/json"},
            )
        except httpx.HTTPError as exc:
            raise ClusterUnavailable(f"Kubernetes API request failed: {exc}") from exc
        if response.status_code == 403:
            raise ClusterUnavailable("The agent is not allowed to read Pulp pods")
        if response.status_code >= 400:
            raise ClusterUnavailable(
                f"Kubernetes API returned {response.status_code}: {response.text[:200]}"
            )
        return response.json()

    async def _pods(self, selector: str) -> list[dict[str, Any]]:
        if not selector:
            return []
        body = await self._get(
            f"/api/v1/namespaces/{self.namespace}/pods",
            {"labelSelector": selector},
        )
        return list(body.get("items") or [])

    async def _events(self) -> dict[str, list[dict[str, Any]]]:
        body = await self._get(
            f"/api/v1/namespaces/{self.namespace}/events",
            {
                "fieldSelector": "involvedObject.kind=Pod",
                "limit": 500,
            },
        )
        grouped: dict[str, list[dict[str, Any]]] = {}
        for item in body.get("items") or []:
            involved = item.get("involvedObject") or {}
            name = involved.get("name")
            if not name:
                continue
            grouped.setdefault(name, []).append(_event(item))
        for events in grouped.values():
            events.sort(key=lambda event: event.get("lastTimestamp") or "", reverse=True)
        return grouped

    async def services(self) -> dict[str, Any]:
        selectors = [
            self.settings.services_label_selector,
            self.settings.services_operator_label_selector,
        ]
        pods: dict[str, dict[str, Any]] = {}
        for selector in selectors:
            for pod in await self._pods(selector):
                name = (pod.get("metadata") or {}).get("name")
                if name:
                    pods[name] = pod
        events = await self._events()

        result: list[dict[str, Any]] = []
        for name, pod in sorted(pods.items()):
            metadata = pod.get("metadata") or {}
            status = pod.get("status") or {}
            labels = metadata.get("labels") or {}
            containers = [
                _container(container) for container in (status.get("containerStatuses") or [])
            ]
            ready = sum(1 for container in containers if container["ready"])
            result.append(
                {
                    "name": name,
                    "namespace": metadata.get("namespace") or self.namespace,
                    "component": labels.get("app.kubernetes.io/component")
                    or labels.get("app")
                    or "",
                    "phase": status.get("phase") or "Unknown",
                    "ready": f"{ready}/{len(containers)}" if containers else "0/0",
                    "restarts": sum(container["restarts"] for container in containers),
                    "node": (pod.get("spec") or {}).get("nodeName") or "",
                    "podIP": status.get("podIP") or "",
                    "startTime": status.get("startTime"),
                    "containers": containers,
                    "conditions": [
                        _condition(condition) for condition in (status.get("conditions") or [])
                    ],
                    "events": events.get(name, [])[:10],
                }
            )

        return {
            "namespace": self.namespace,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "pods": result,
        }

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None
