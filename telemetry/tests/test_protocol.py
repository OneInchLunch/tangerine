from __future__ import annotations

import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_protocol_files_match_pinned_hash() -> None:
    entries = {}
    for line in (ROOT / "PROTOCOL.sha256").read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        digest, path = line.split(None, 1)
        entries[path.strip()] = digest

    assert set(entries) == {
        "tangerine_telemetry/schema.py",
        "tangerine_telemetry/security.py",
    }
    for path, digest in entries.items():
        actual = hashlib.sha256((ROOT / path).read_bytes()).hexdigest()
        assert actual == digest, f"{path} does not match PROTOCOL.sha256"
