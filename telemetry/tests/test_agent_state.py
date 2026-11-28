from __future__ import annotations

from datetime import datetime, timedelta, timezone

from tangerine_telemetry.agent.state import State
from tangerine_telemetry.schema import CONSENT_VERSION


def test_identity_persists_across_reopen(tmp_path):
    first = State(str(tmp_path))
    instance_id = first.instance_id
    public_key = first.public_key
    first.close()

    second = State(str(tmp_path))
    assert second.instance_id == instance_id
    assert second.public_key == public_key
    assert second.consent == "unknown"
    second.close()


def test_consent_and_queue(tmp_path):
    state = State(str(tmp_path))
    state.set_consent(True, CONSENT_VERSION)
    assert state.consent == "granted"
    assert state.consent_version == CONSENT_VERSION
    assert state.seconds_until_next_send() == 0

    state.queue_payload({"schema": 1, "value": "x"})
    assert state.queue_depth() == 1
    assert state.take_queue() == {"schema": 1, "value": "x"}
    assert state.queue_depth() == 0

    state.set_success(
        server_consent_version=CONSENT_VERSION,
        interval_seconds=3600,
        jitter_seconds=0,
    )
    assert state.registered
    assert state.seconds_until_next_send(
        now=datetime.now(timezone.utc) - timedelta(seconds=1)
    ) > 0
    state.close()


def test_stale_consent_and_reset(tmp_path):
    state = State(str(tmp_path))
    original = state.instance_id
    state.set_consent(True, CONSENT_VERSION)
    state.mark_stale(True)
    assert state.consent == "stale"

    state.set_consent(True, CONSENT_VERSION)
    assert state.consent == "granted"

    state.reset()
    assert state.consent == "unknown"
    assert state.instance_id != original
    state.close()
