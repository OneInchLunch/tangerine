# Changelog

## 0.2.0

### Telemetry and privacy

- Added an optional telemetry agent with **prompt-only** consent: it deploys with
  the chart but sends nothing until an administrator reviews the notice and
  allows it. The auto-consent mode is gone.
- The full privacy policy is embedded in the consent dialog and Settings with a
  versioned notice (`2026-11-26-v2`), an administrator-authority confirmation,
  and a single confirmed **Disable and delete my data** flow that removes stored
  heartbeats and resets the installation identity.
- Heartbeats are limited to versions, deployment shape, plugin versions,
  environment, and a random installation ID, and each heartbeat is signed with a
  per-installation Ed25519 key. No names, addresses, object identifiers, or
  content.
- The agent is served at `/telemetry` on the Tangerine host; its image is
  `oneinchlunch/tangerine-telemetry-agent`. The collector, database, and Grafana
  dashboard remain private.
- Settings hides the instance and heartbeat detail rows while telemetry is off,
  undecided, or stale.

### Content and plugins

- **Plugins & Content** merges the plugin inventory into `/content`: in-use and
  installed-plugin cards, a plugin accordion, and a content-type drawer.
  `/plugins` redirects to `/content`.
- Plugins are hidden only when they have neither content nor a repository of
  their type. Repository-only plugins stay visible so first uploads work; the
  text filter and deep links still reach hidden plugins.
- The content inventory renders behind a **Your content is loading…** spinner.
  If it is still loading after seven seconds, a dismissible warning names the
  `CONN_MAX_AGE = 0` cause and the Pulp CR fix. Inventory counts are cached for
  five minutes.
- Content guards gain an inventory and creation screen for content-redirect,
  environment-header, X.509, and RHSM guards; composite guards stay read-only.
  Distribution metadata gains a content-guard picker.
- Artifacts gain a content-addressed inventory with size, checksums, and
  downloads through the core artifact distribution; object-storage deployments
  show a non-link fallback.
- Repository detail can modify content (add units or remove units from a base
  version) and delete non-latest versions through scoped gateway endpoints.
- Checkpoint publications and distributions are hidden for on-demand and
  streamed remotes, where lazy content cannot produce reliable checkpoint
  metadata.

### Dashboard and Pulp Services

- **Workers** becomes **Pulp Services**: a read-only pod table from the telemetry
  agent with containers, conditions, and recent events, alongside the
  application-worker inventory. The pod view is admin-only and never reads logs,
  environment variables, or secrets.
- The dashboard Storage card names the backend (filesystem, S3, or Azure) from
  the Pulp CR status, with a `/status/` fallback.
- The Transport security card reports whether the Pulp CR mounts a trusted CA
  bundle and whether the ConfigMap key is present; it shows **No Pulp CR**
  instead of a false failure when Helm `lookup` is unavailable.
- A seven-day Task health card adds failure rate, failed and active task counts,
  and the most recent failures.

### Performance and reliability

- The Pulp chart reuses PostgreSQL connections by default
  (`database.connMaxAge: 300`, `database.connHealthChecks: true`), rendered as
  `PULP_DATABASES__default__CONN_MAX_AGE` and `..._CONN_HEALTH_CHECKS` on the
  api, content, and worker pods. With a remote database this cut API requests
  from ~0.5 s to ~0.25 s and 12 parallel counts from 3.06 s to 1.48 s.
- Content inventory counts are cached and invalidated by repository and content
  writes.
- The Pulp chart documents that the mounted trust bundle replaces the
  container's system store, so it must include the public roots alongside the
  private CA.

### Images and packaging

- Hardened Alpine images: nginx 1.31 slim for the UI, Python 3.15 for the
  gateway and agent, non-root runtime, and no package manager or build tools.
  Image scanning fell from 759 findings (42 Critical) to 87 (0 Critical).
- The sidebar version includes the image build suffix (for example
  `v0.2.0-20261128T114751Z`) instead of the plain release version.
- The Tangerine chart adds telemetry, `pulpStorage` and `pulpTrust` values,
  checkpoint handling, and database connection reuse. `appVersion` is 0.2.0;
  the chart version is 0.3.0.
- Public artifacts: UI, gateway, and telemetry agent `0.2.0`; chart `0.3.0`.
  The new agent repository is `oneinchlunch/tangerine-telemetry-agent`.

### Build and release

- CI uses declarative inputs for build channel, image target, product and chart
  versions, scan mode, and optional alpha deployment.
- Prebuilt dependency containers, Kaniko image builds, syft/Grype scans,
  versioned scan artifacts, and manual Docker Hub publish jobs on protected
  refs.
- The public documentation is a prebuilt MkDocs Material site on GitHub Pages,
  including the privacy page at `/privacy/`.

### Fixes

- Publication repository filtering now lists only installed plugins.
- Telemetry chart values are nil-safe when an upgrade reuses old values.
- The dashboard reads the storage backend from Pulp CR status instead of only
  `/status/`.
- The telemetry pod view can reach the Kubernetes API.
- The content page no longer shows every plugin and then removes the empty ones.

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
