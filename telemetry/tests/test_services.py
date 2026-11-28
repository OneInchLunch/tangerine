from __future__ import annotations

from fastapi.testclient import TestClient

from tangerine_telemetry.agent.app import create_app
from tangerine_telemetry.agent.cluster import ClusterUnavailable
from tangerine_telemetry.agent.state import State
from tangerine_telemetry.settings import AgentSettings


class FakeCluster:
    def __init__(self, payload=None, error: Exception | None = None) -> None:
        self.payload = payload
        self.error = error
        self.closed = False

    async def services(self):
        if self.error:
            raise self.error
        return self.payload

    async def close(self) -> None:
        self.closed = True


def _settings(tmp_path, *, enabled: bool) -> AgentSettings:
    return AgentSettings(
        mode="prompt",
        endpoint="https://telemetry.example.test",
        environment="dev",
        data_dir=str(tmp_path),
        version="0.1.4",
        chart_version="0.3.0",
        pulp_url="",
        privacy_url="https://example.test/privacy",
        require_session=False,
        services_enabled=enabled,
        services_namespace="pulp",
    )


def test_pulp_services_returns_the_sanitized_pod_view(tmp_path):
    settings = _settings(tmp_path, enabled=True)
    state = State(settings.data_dir)
    payload = {
        "namespace": "pulp",
        "generatedAt": "2026-11-27T00:00:00+00:00",
        "pods": [{"name": "pulp-api-1", "phase": "Running", "ready": "1/1"}],
    }
    app = create_app(settings, state=state, cluster=FakeCluster(payload))

    with TestClient(app) as client:
        response = client.get("/pulp/services")
        assert response.status_code == 200
        assert response.json()["pods"][0]["name"] == "pulp-api-1"
        assert client.get("/telemetry/pulp/services").status_code == 200


def test_pulp_services_is_disabled_and_reports_cluster_errors(tmp_path):
    settings = _settings(tmp_path, enabled=False)
    app = create_app(settings, state=State(settings.data_dir), cluster=FakeCluster())
    with TestClient(app) as client:
        assert client.get("/pulp/services").status_code == 503

    settings = _settings(tmp_path, enabled=True)
    app = create_app(
        settings,
        state=State(settings.data_dir),
        cluster=FakeCluster(error=ClusterUnavailable("not allowed to read pods")),
    )
    with TestClient(app) as client:
        response = client.get("/pulp/services")
        assert response.status_code == 503
        assert "not allowed" in response.json()["detail"]
