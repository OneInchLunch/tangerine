# Tangerine telemetry agent

This package implements the optional anonymous heartbeat **agent** that runs
inside a Tangerine deployment. The public-ingest collector, its Kubernetes
manifests, Grafana dashboard, and compliance records live in the private
private collector repository.

Telemetry is prompt-only: nothing is sent until an administrator allows it.

## Privacy boundary

The heartbeat contains only:

- a random instance identifier and the installation's Ed25519 public key
- Tangerine, chart, and build versions
- deployment shape: Helm/Kubernetes, auth mode, gateway enabled, replica count,
  OS, architecture, environment (`dev` or `prod`)
- Pulp core version, installed plugin names/versions, and `domain_enabled`
- the consent version and grant time

It never contains hostnames, URLs, IP addresses, repository or package names,
usernames, email addresses, group or role names, SSO tenant identifiers, Pulp
hrefs, query strings, or content.

## Agent

The chart deploys one agent replica with a small PVC. The agent is reached
through the same origin as the UI at `/telemetry`.

```sh
tangerine-telemetry agent
```

State lives in `/data/state.db` (SQLite, mode 0600):

- instance UUID, Ed25519 key pair
- consent state and version
- last/next send time and the last error
- one pending heartbeat snapshot for retries

The heartbeat interval is 24 hours with up to one hour of jitter. The collector
accepts at most one heartbeat per instance per 12 hours and returns `429` with
`Retry-After` when one arrives too early, so clock drift and retries cannot
create duplicate data.

## Protocol

`schema.py` and `security.py` are the canonical wire protocol. The private
collector vendors them byte-for-byte and pins the copy in its
`PROTOCOL.sha256`; run `telemetry/tests/test_protocol.py` on both sides.

## Tests

```sh
pip install -e "telemetry[test]"
pytest telemetry -q
```

The agent suite needs no database. Collector tests live in the private
repository and need PostgreSQL.
