from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

import pytest

from tangerine_telemetry.schema import (
    CONSENT_VERSION,
    ConsentState,
    DeploymentInfo,
    HeartbeatPayload,
    TangerineInfo,
)
from tangerine_telemetry.settings import AgentSettings


def make_payload(*, instance_id=None, environment: str = "dev") -> HeartbeatPayload:
    now = datetime.now(timezone.utc)
    return HeartbeatPayload(
        instance_id=instance_id or uuid4(),
        environment=environment,
        tangerine=TangerineInfo(
            version="0.1.4", chart_version="0.3.0", build="abc1234"
        ),
        deployment=DeploymentInfo(
            mode="helm",
            kubernetes=True,
            auth_mode="session",
            gateway_enabled=False,
            replicas=1,
            os="linux",
            arch="x86_64",
        ),
        consent=ConsentState(version=CONSENT_VERSION, granted_at=now),
        sent_at=now,
    )


@pytest.fixture()
def agent_settings(tmp_path) -> AgentSettings:
    return AgentSettings(
        mode="prompt",
        endpoint="https://telemetry.example.test",
        environment="dev",
        data_dir=str(tmp_path),
        version="0.1.4",
        chart_version="0.3.0",
        build="abc1234",
        pulp_url="",
        privacy_url="https://example.test/privacy",
    )
