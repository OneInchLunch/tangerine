from __future__ import annotations

from fastapi.testclient import TestClient

from tangerine_telemetry.agent.app import create_app
from tangerine_telemetry.agent.state import State
from tangerine_telemetry.schema import CONSENT_VERSION
from tangerine_telemetry.settings import AgentSettings


def _settings(tmp_path) -> AgentSettings:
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
    )


def test_status_consent_and_delete(tmp_path):
    settings = _settings(tmp_path)
    state = State(settings.data_dir)
    app = create_app(settings, state=state)

    with TestClient(app) as client:
        status = client.get("/status")
        assert status.status_code == 200
        assert status.json()["consent"] == "unknown"
        assert status.json()["environment"] == "dev"

        aliased = client.get("/telemetry/status")
        assert aliased.status_code == 200
        assert aliased.json()["consent"] == "unknown"

        notice = client.get("/consent")
        assert notice.status_code == 200
        body = notice.json()
        assert body["version"] == CONSENT_VERSION
        assert body["payload"]["schema"] == 1
        assert body["payload"]["instance_id"] == state.instance_id

        denied = client.post(
            "/consent",
            json={"granted": True, "version": CONSENT_VERSION},
        )
        assert denied.status_code == 403

        accepted = client.post(
            "/consent",
            json={"granted": True, "version": CONSENT_VERSION},
            headers={"X-Tangerine-Telemetry": "1"},
        )
        assert accepted.status_code == 200
        assert accepted.json()["consent"] == "granted"

        stale = client.post(
            "/consent",
            json={"granted": True, "version": "old"},
            headers={"X-Tangerine-Telemetry": "1"},
        )
        assert stale.status_code == 409

        deleted = client.request(
            "DELETE",
            "/data",
            headers={"X-Tangerine-Telemetry": "1"},
        )
        assert deleted.status_code == 204
        after = client.get("/status")
        assert after.json()["consent"] == "unknown"
