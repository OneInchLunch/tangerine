"""Optional telemetry agent for Tangerine.

The agent runs inside a Tangerine deployment behind a same-origin
``/telemetry`` Ingress path. It stores the installation identity, the
administrator's consent choice, and a small retry queue in SQLite.

Nothing in the agent sends data until an administrator explicitly grants
consent. The heartbeat schema is intentionally small and contains no names,
addresses, URLs, IPs, object identifiers, or content.

The public-ingest collector, its deployment, and the Grafana dashboard live in
a separate private collector repository.
"""

__version__ = "0.1.0"
