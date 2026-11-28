"""SQLite state for one telemetry agent.

The database lives on the agent's PVC. It holds the installation identity, the
administrator's consent choice, the last/next send times, and one pending
heartbeat snapshot. The Ed25519 private key never leaves this file.
"""

from __future__ import annotations

import json
import os
import sqlite3
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from ..security import new_keypair

STATE_FILE = "state.db"


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _iso(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat()


def _parse(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


class State:
    def __init__(self, data_dir: str) -> None:
        directory = Path(data_dir)
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / STATE_FILE
        self._lock = threading.RLock()
        self._db = sqlite3.connect(
            path, timeout=10, check_same_thread=False, isolation_level=None
        )
        try:
            os.chmod(path, 0o600)
        except OSError:
            pass
        self._db.execute("PRAGMA journal_mode=WAL")
        self._db.execute("PRAGMA synchronous=NORMAL")
        self._db.execute("PRAGMA busy_timeout=5000")
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
        )
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS queue ("
            "id INTEGER PRIMARY KEY CHECK (id = 1), "
            "payload TEXT NOT NULL, "
            "created_at TEXT NOT NULL)"
        )
        self.ensure_identity()

    # -- primitives --------------------------------------------------------

    def get(self, key: str, default: str = "") -> str:
        with self._lock:
            row = self._db.execute(
                "SELECT value FROM state WHERE key = ?", (key,)
            ).fetchone()
        return row[0] if row else default

    def set(self, key: str, value: str) -> None:
        with self._lock:
            self._db.execute(
                "INSERT INTO state (key, value) VALUES (?, ?) "
                "ON CONFLICT (key) DO UPDATE SET value = excluded.value",
                (key, value),
            )

    def delete(self, key: str) -> None:
        with self._lock:
            self._db.execute("DELETE FROM state WHERE key = ?", (key,))

    # -- identity ----------------------------------------------------------

    def ensure_identity(self) -> None:
        with self._lock:
            if self.get("instance_id") and self.get("private_key"):
                return
            private_key, public_key = new_keypair()
            self.set("instance_id", str(uuid4()))
            self.set("private_key", private_key)
            self.set("public_key", public_key)
            self.set("consent", "unknown")
            self.set("registered", "0")

    @property
    def instance_id(self) -> str:
        return self.get("instance_id")

    @property
    def private_key(self) -> str:
        return self.get("private_key")

    @property
    def public_key(self) -> str:
        return self.get("public_key")

    # -- consent -----------------------------------------------------------

    @property
    def consent(self) -> str:
        value = self.get("consent", "unknown")
        if value not in {"unknown", "granted", "denied"}:
            return "unknown"
        if value == "granted" and self.get("consent_stale") == "1":
            return "stale"
        return value

    @property
    def consent_version(self) -> str:
        return self.get("consent_version")

    def set_consent(self, granted: bool, version: str) -> None:
        self.set("consent", "granted" if granted else "denied")
        self.set("consent_version", version)
        self.set("consent_at", _iso(_utcnow()))
        self.set("consent_stale", "0")
        self.set("last_error", "")
        if granted:
            self.set_next_send_at(_utcnow())
        else:
            self.set("next_send_at", "")
            self.clear_queue()

    def mark_stale(self, value: bool = True) -> None:
        self.set("consent_stale", "1" if value else "0")

    # -- registration and scheduling ---------------------------------------

    @property
    def registered(self) -> bool:
        return self.get("registered") == "1"

    def set_registered(self, value: bool) -> None:
        self.set("registered", "1" if value else "0")

    def next_send_at(self) -> datetime | None:
        return _parse(self.get("next_send_at"))

    def set_next_send_at(self, value: datetime) -> None:
        self.set("next_send_at", _iso(value))

    def set_next_send_in(self, seconds: int) -> None:
        self.set_next_send_at(_utcnow() + timedelta(seconds=max(60, seconds)))

    def seconds_until_next_send(self, now: datetime | None = None) -> int:
        now = now or _utcnow()
        next_at = self.next_send_at()
        if next_at is None:
            return 0
        return max(0, int((next_at - now).total_seconds()))

    def set_success(
        self,
        *,
        server_consent_version: str,
        interval_seconds: int,
        jitter_seconds: int,
    ) -> None:
        now = _utcnow()
        self.set("registered", "1")
        self.set("last_sent_at", _iso(now))
        self.set_next_send_in(interval_seconds + max(0, jitter_seconds))
        self.set("last_error", "")
        self.clear_queue()
        if server_consent_version and server_consent_version != self.consent_version:
            self.mark_stale(True)

    def set_error(self, message: str, *, retry_seconds: int = 3600) -> None:
        self.set("last_error", message[:500])
        self.set_next_send_in(retry_seconds)

    # -- queue -------------------------------------------------------------

    def queue_payload(self, payload: dict[str, Any]) -> None:
        encoded = json.dumps(payload, separators=(",", ":"), sort_keys=True)
        with self._lock:
            self._db.execute(
                "INSERT INTO queue (id, payload, created_at) VALUES (1, ?, ?) "
                "ON CONFLICT (id) DO UPDATE SET "
                "payload = excluded.payload, created_at = excluded.created_at",
                (encoded, _iso(_utcnow())),
            )

    def take_queue(self) -> dict[str, Any] | None:
        with self._lock:
            row = self._db.execute(
                "SELECT payload FROM queue WHERE id = 1"
            ).fetchone()
            if row is None:
                return None
            self._db.execute("DELETE FROM queue WHERE id = 1")
        try:
            return json.loads(row[0])
        except json.JSONDecodeError:
            return None

    def clear_queue(self) -> None:
        with self._lock:
            self._db.execute("DELETE FROM queue WHERE id = 1")

    def queue_depth(self) -> int:
        with self._lock:
            row = self._db.execute("SELECT count(*) FROM queue").fetchone()
        return int(row[0]) if row else 0

    # -- status and reset --------------------------------------------------

    def status(self, *, mode: str, environment: str, current_consent_version: str, privacy_url: str) -> dict[str, Any]:
        return {
            "mode": mode,
            "environment": environment,
            "consent": self.consent,
            "consentVersion": self.consent_version or current_consent_version,
            "currentConsentVersion": current_consent_version,
            "instanceId": self.instance_id,
            "registered": self.registered,
            "lastSentAt": self.get("last_sent_at") or None,
            "nextSendAt": self.get("next_send_at") or None,
            "queueDepth": self.queue_depth(),
            "lastError": self.get("last_error") or None,
            "privacyUrl": privacy_url,
        }

    def reset(self) -> None:
        with self._lock:
            self._db.execute("DELETE FROM state")
            self._db.execute("DELETE FROM queue")
        self.ensure_identity()

    def ping(self) -> bool:
        with self._lock:
            self._db.execute("SELECT 1").fetchone()
        return True

    def close(self) -> None:
        with self._lock:
            self._db.close()
