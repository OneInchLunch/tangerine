from __future__ import annotations

import base64
from datetime import datetime, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError

from tangerine_telemetry.schema import (
    CONSENT_VERSION,
    ConsentState,
    DeploymentInfo,
    HeartbeatPayload,
    RegistrationPayload,
    TangerineInfo,
)
from tangerine_telemetry.security import new_keypair


def base_payload(**overrides):
    now = datetime.now(timezone.utc)
    values = {
        "instance_id": uuid4(),
        "environment": "dev",
        "tangerine": TangerineInfo(
            version="0.1.4", chart_version="0.3.0", build="abc1234"
        ),
        "deployment": DeploymentInfo(),
        "consent": ConsentState(version=CONSENT_VERSION, granted_at=now),
        "sent_at": now,
    }
    values.update(overrides)
    return HeartbeatPayload(**values)


def test_schema_alias_is_emitted():
    payload = base_payload()
    encoded = payload.as_json()
    assert encoded["schema"] == 1
    assert "schema_version" not in encoded
    assert encoded["environment"] == "dev"


def test_unknown_field_is_rejected():
    with pytest.raises(ValidationError):
        base_payload(unexpected="value")


def test_invalid_environment_is_rejected():
    with pytest.raises(ValidationError):
        base_payload(environment="staging")


def test_public_key_must_be_32_bytes():
    _, public_key = new_keypair()
    payload = base_payload()
    registration = RegistrationPayload(
        instance_id=payload.instance_id,
        public_key=public_key,
        heartbeat=payload,
    )
    assert registration.public_key == public_key

    with pytest.raises(ValidationError):
        RegistrationPayload(
            instance_id=payload.instance_id,
            public_key=base64.b64encode(b"short").decode(),
            heartbeat=payload,
        )
