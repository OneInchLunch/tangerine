from __future__ import annotations

from datetime import datetime, timezone

from tangerine_telemetry.security import (
    hash_client_ip,
    new_keypair,
    sign,
    verify,
)


def test_signature_round_trip_and_tamper():
    private_key, public_key = new_keypair()
    body = b'{"hello":"world"}'
    signature = sign(private_key, "123", "nonce", body)
    assert verify(public_key, signature, "123", "nonce", body)
    assert not verify(public_key, signature, "124", "nonce", body)
    assert not verify(public_key, signature, "123", "other", body)
    assert not verify(public_key, signature, "123", "nonce", body + b" ")


def test_ip_hash_is_stable_within_a_window_and_hides_the_address():
    window = datetime(2026, 11, 23, 12, tzinfo=timezone.utc)
    first = hash_client_ip("203.0.113.5", "secret", window)
    second = hash_client_ip("203.0.113.5", "secret", window)
    different = hash_client_ip("203.0.113.6", "secret", window)
    assert first == second
    assert first != different
    assert "203.0.113.5" not in first
