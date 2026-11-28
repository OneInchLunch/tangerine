# Changelog

## 0.2.0

- Telemetry is prompt-only: the agent is deployed, but nothing is sent until an
  administrator allows it. The auto-consent `enabled` mode was removed.
- The full privacy policy is embedded in the consent dialog and Settings, with
  an administrator-authority confirmation and consent version `2026-11-26-v2`.
- The telemetry agent is published as `oneinchlunch/tangerine-telemetry-agent`;
  the collector, its manifests, and Grafana remain private. The public chart
  defaults to `telemetry.mode: prompt` and the public collector endpoint.
- **Pulp Services** replaces Workers: a read-only pod table with containers,
  conditions, and recent events when the optional agent is deployed, alongside
  the application worker inventory.
- **Plugins & Content** merges the plugin inventory into the content browser,
  with in-use and installed-plugin cards and content-visibility rules.
- Dashboard storage backend and trusted-CA card; checkpoint publications and
  distributions are hidden for on-demand/streamed remotes.
- Artifacts link through the core artifact distribution by UUID when available,
  with an object-storage fallback.
- Telemetry settings use one confirmed disable-and-delete flow.
- The app version is compiled from the release version rather than
  `package.json`, and appears in the sidebar brand with the image build suffix
  (for example `v0.2.0-<timestamp>`).
- The content page waits for the full plugin and content inventory behind a
  **Your content is loading…** spinner, then warns after seven seconds with the
  common `CONN_MAX_AGE = 0` cause and the Pulp CR fix. Counts are cached for
  five minutes.
- The Pulp chart reuses PostgreSQL connections by default
  (`database.connMaxAge: 300`, `database.connHealthChecks: true`) and documents
  the trusted CA bundle requirements.

## 0.1.4

- RPM repository metadata signing: superuser-only repository form, Pulp chart
  key/script provisioning, and verification guidance.
- Companion `pulp` Helm chart with external database, S3 object storage, and
  signing support.
- SSO gateway documentation for Google, Microsoft Entra ID, Keycloak, and
  generic OIDC providers.
- Review remediation: scope validation, gateway task waits, capability gates,
  URL-backed page sizes, and structural splits.
- Single UI replica by default; sticky top bar no longer moves on overscroll.

## 0.1.0

- Initial public release: dashboard, repositories, remotes, distributions,
  publications, content browser, tasks, workers, operations, import/export,
  RBAC, signing inventory, plugins, API admin, settings, and quick switcher.
- Optional OIDC gateway with declarative access rules and Pulp RBAC.
- Docker image and Helm chart.
