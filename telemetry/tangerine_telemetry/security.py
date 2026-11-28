"""Signing, key handling, client-IP resolution, and rate-limit keys."""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import ipaddress
from datetime import datetime
from typing import Iterable

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)
from cryptography.hazmat.primitives.serialization import (
    Encoding,
    NoEncryption,
    PrivateFormat,
    PublicFormat,
)
from fastapi import Request


def new_keypair() -> tuple[str, str]:
    """Return ``(private_b64, public_b64)`` for a fresh Ed25519 key pair."""

    private = Ed25519PrivateKey.generate()
    private_raw = private.private_bytes(
        Encoding.Raw, PrivateFormat.Raw, NoEncryption()
    )
    public_raw = private.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)
    return (
        base64.b64encode(private_raw).decode("ascii"),
        base64.b64encode(public_raw).decode("ascii"),
    )


def public_key_bytes(public_b64: str) -> bytes:
    try:
        raw = base64.b64decode(public_b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("public key is not valid base64") from exc
    if len(raw) != 32:
        raise ValueError("public key must be 32 bytes")
    return raw


def signature_message(timestamp: str, nonce: str, body: bytes) -> bytes:
    return f"{timestamp}.{nonce}.".encode("utf-8") + body


def sign(private_b64: str, timestamp: str, nonce: str, body: bytes) -> str:
    private_raw = base64.b64decode(private_b64, validate=True)
    private = Ed25519PrivateKey.from_private_bytes(private_raw)
    signature = private.sign(signature_message(timestamp, nonce, body))
    return base64.b64encode(signature).decode("ascii")


def verify(
    public_b64: str, signature_b64: str, timestamp: str, nonce: str, body: bytes
) -> bool:
    try:
        public = Ed25519PublicKey.from_public_bytes(public_key_bytes(public_b64))
        signature = base64.b64decode(signature_b64, validate=True)
    except (binascii.Error, ValueError):
        return False
    try:
        public.verify(signature, signature_message(timestamp, nonce, body))
    except InvalidSignature:
        return False
    return True


def hash_client_ip(client_ip: str, secret: str, window_start: datetime) -> str:
    """Stable, non-reversible bucket key; raw addresses are never stored."""

    material = f"{client_ip}|{int(window_start.timestamp())}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), material, hashlib.sha256).hexdigest()


def _is_trusted(peer: str, trusted: Iterable[str]) -> bool:
    networks = []
    for entry in trusted:
        try:
            networks.append(ipaddress.ip_network(entry, strict=False))
        except ValueError:
            continue
    if not networks:
        # Empty means "trust the forwarded chain". The ingest Service is only
        # reachable through the ingress NetworkPolicy.
        return True
    try:
        address = ipaddress.ip_address(peer)
    except ValueError:
        return False
    return any(address in network for network in networks)


def client_ip(request: Request, trusted_proxies: Iterable[str]) -> str:
    peer = request.client.host if request.client else ""
    if not _is_trusted(peer, trusted_proxies):
        return peer
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    real = request.headers.get("x-real-ip", "")
    return real.strip() or peer
