<h1 align="center">
  <img src="docs/images/tangerine.svg" width="44" height="44" alt="Tangerine logo" />
  Tangerine
</h1>

<p align="center">
  <strong>A modern, full-admin web console for Pulp.</strong><br />
  Repositories, content, tasks, RBAC, and optional OIDC SSO — without forking Pulp.
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="Version 0.2.0" src="https://img.shields.io/badge/version-0.2.0-ea580c?style=flat-square" /></a>
  <a href="LICENSE"><img alt="Apache-2.0 license" src="https://img.shields.io/github/license/OneInchLunch/tangerine?style=flat-square" /></a>
  <a href="https://pulpproject.org/"><img alt="Pulp 3.x" src="https://img.shields.io/badge/Pulp-3.x-2b6cb0?style=flat-square" /></a>
  <a href="https://hub.docker.com/r/oneinchlunch/tangerine-ui"><img alt="Docker pulls" src="https://img.shields.io/docker/pulls/oneinchlunch/tangerine-ui?style=flat-square&amp;logo=docker" /></a>
</p>

<p align="center">
  <a href="docs/sso.md"><img alt="SSO: OIDC, Google Workspace, Microsoft Entra ID, Keycloak" src="https://img.shields.io/badge/SSO-OIDC%20%7C%20Google%20%7C%20Entra%20%7C%20Keycloak-ea580c?style=flat-square" /></a>
  <a href="docs/developer/helm.md"><img alt="Helm chart" src="https://img.shields.io/badge/Helm-chart-0f1689?style=flat-square&amp;logo=helm" /></a>
  <a href="docs/developer/testing.md"><img alt="Tests: 146 unit, 82 end-to-end" src="https://img.shields.io/badge/tests-146%20unit%20%7C%2082%20e2e-brightgreen?style=flat-square" /></a>
  <a href="SECURITY.md"><img alt="Security: 0 critical findings" src="https://img.shields.io/badge/security-0%20critical-brightgreen?style=flat-square" /></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/user-guide.md">User guide</a> ·
  <a href="docs/sso.md">SSO</a> ·
  <a href="docs/developer/architecture.md">Developer guide</a>
</p>

Tangerine is a static React single-page application that talks directly to the
Pulp REST API from the browser. It is not a fork of `pulp/pulp-ui`, has no
backend of its own, and is designed to run on the same origin as Pulp:

```text
https://pulp.example.com/ui/     -> Tangerine (static files)
https://pulp.example.com/pulp/   -> Pulp API and content app
```

Because the UI and API share an origin, Pulp's normal session cookie and CSRF
handling work without cross-site tricks. The optional SSO gateway is a separate
Python service that brokers OpenID Connect for stock Pulp.

<p align="center">
  <img src="docs/images/dashboard.webp" alt="Tangerine dashboard" width="100%" />
</p>

## Why Tangerine?

- **The whole admin workflow, not just a browser.** Repositories, remotes,
  distributions, publications, content, artifacts, tasks, Pulp Services,
  operations, RBAC, signing, and import/export live in one console.
- **SSO for stock Pulp.** An optional OIDC gateway adds Google Workspace,
  Microsoft Entra ID, Keycloak, or generic OIDC login, declarative access rules,
  and repository-scoped administrators without forking Pulp.
- **Plugin-aware.** The content browser discovers the installed plugin set,
  groups versioned packages, and surfaces OSV vulnerability badges.
- **Same-origin by design.** Pulp's session cookie and CSRF handling work
  normally; Tangerine never stores credentials in browser storage.
- **Deploy your way.** A static nginx image, Docker Compose, Helm with Traefik,
  an external PostgreSQL for the gateway, and S3-compatible object storage.

## Who it's for

Pulp administrators, platform and repository teams, and self-hosted operators
who want a faster admin surface and a supported SSO path for stock Pulp.

## What it does

- **Repositories** — create, edit, sync, publish, scan, retain versions, and
  delete repositories across File, RPM, Debian, Python, Container, Ansible,
  Maven, NPM, and Hugging Face plugins.
- **Remotes and distributions** — create typed remotes, manage write-only
  credentials, expose content, and switch a distribution between a repository
  and a pinned publication.
- **Publications** — immutable snapshots with plugin-specific settings, filters,
  inspection, and deletion.
- **Plugins & Content** — installed-plugin cards, plugin and type discovery,
  server or page-scoped search, repository filters, package/version grouping,
  uploads, and OSV vulnerability badges.
- **Artifacts** — the stored files behind content, with checksums, core artifact
  download links, and object-storage guidance.
- **Tasks and Pulp Services** — live task state, cancellation, details, the
  application worker inventory, and a read-only Pulp pod/event view when the
  optional telemetry agent is deployed.
- **Operations** — orphan cleanup, artifact repair, space reclaim, schedules,
  and Pulp/filesystem import/export.
- **Users, groups, roles** — accounts, membership, role assignment, object
  roles, and custom roles.
- **Signing and plugins** — signing-service inventory, RPM repository metadata
  signing, and installed-plugin inventory. Plugins are inventory-only; changing
  the set requires a Pulp image or operator change.
- **API admin** — a schema-driven request console for endpoints without a
  curated screen.
- **SSO** — optional Google, Microsoft Entra ID, Keycloak, or generic OIDC login
  through the Tangerine gateway, with declarative access rules and Pulp RBAC.
- **Telemetry and privacy** — an optional prompt-only anonymous heartbeat with
  the full policy embedded in the consent dialog and Settings. Nothing is sent
  until an administrator allows it.
- **Fast shell** — command palette (`Ctrl`/`Cmd`+`K`), URL-backed list state,
  light/dark/system themes, and a responsive sidebar.

| Repositories | Content | Pulp Services |
| --- | --- | --- |
| ![Repositories](docs/images/repositories.webp) | ![Content types](docs/images/content-types.webp) | ![Pulp Services](docs/images/workers.webp) |

## Supported Pulp plugins

Tangerine discovers the installed plugin set from the Pulp API. Curated
coverage includes **File, RPM, Debian, Python, Container, Ansible, Gem, Maven,
NPM, and Hugging Face**, plus core, certguard, and the installed-plugin
inventory. Plugin installation and removal stay operator-side because Pulp has
no REST API for changing the plugin set.

## Quick start

Requirements: Docker with Compose, Node.js `>= 22.12`, and Chromium for the
end-to-end tests.

```sh
docker compose up -d

# Set the local Pulp administrator password once the container is healthy.
docker compose exec pulp pulpcore-manager reset-admin-password --password admin

npm install
npm run dev
```

Open <http://127.0.0.1:5173/ui/> and sign in as `admin` / `admin`.

Vite proxies `/pulp` to `http://localhost:8080`, so the browser sees a single
origin exactly as it will in production. Use `PULP_PROXY` to point the dev
server at another Pulp host:

```sh
PULP_PROXY=http://pulp.example.com:8080 npm run dev
```

The compose file mounts `deploy/example/settings/settings.py`, a disposable
development settings file. It trusts localhost, enables the bundled Redis cache,
and disables token auth. Never reuse it in production.

## Production

### Build the image

```sh
docker build --build-arg VITE_BASE_PATH=/ui/ -t oneinchlunch/tangerine-ui:0.2.0 .
docker run --rm -p 8090:8080 oneinchlunch/tangerine-ui:0.2.0
curl http://127.0.0.1:8090/healthz
```

The image is static nginx. It serves `/ui/`, redirects `/` and `/ui` to `/ui/`,
falls back to `index.html` for deep links, and exposes `/healthz`.

Published images:

- `oneinchlunch/tangerine-ui`
- `oneinchlunch/tangerine-gateway`
- `oneinchlunch/tangerine-telemetry-agent` with the release that enables
  prompt-only telemetry

The optional telemetry agent is deployed only when `telemetry.mode` is `prompt`;
set `disabled` to render no agent.

### Helm

The chart lives in `deploy/helm/tangerine` and is published as an OCI chart:

```sh
helm upgrade --install tangerine \
  oci://registry-1.docker.io/oneinchlunch/tangerine \
  --version 0.3.0 --namespace pulp \
  --set image.tag=0.2.0 \
  --set ingress.hosts[0].host=pulp.example.com \
  --set ingress.tls[0].secretName=pulp-tls
```

`deploy/helm/pulp` deploys Pulp with Pulp Operator, an external database, and
S3-compatible object storage. The charts are separate releases so the UI and
Pulp upgrade independently. See [Installation](docs/installation.md) and
[the Helm guide](docs/developer/helm.md).

### Pulp requirements

For same-origin session authentication, Pulp needs a matching content origin,
trusted CSRF origins, and secure cookies in production:

```python
ALLOWED_HOSTS = ["pulp.example.com"]
CONTENT_ORIGIN = "https://pulp.example.com"
CSRF_TRUSTED_ORIGINS = ["https://pulp.example.com"]
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
```

Traefik (or another ingress) must forward `X-Forwarded-Proto` and
`X-Forwarded-Host`, and the Pulp cookies must use path `/`.

## SSO that works with stock Pulp

Tangerine can broker OIDC through `gateway/`, a small Python service that answers
Traefik `forwardAuth` requests with an identity header Pulp reads through
`JSONHeaderRemoteAuthentication`. It does not modify or fork Pulp.

| Provider | Login | Access rules |
| --- | --- | --- |
| **Google Workspace** | OIDC, optional hosted-domain policy | Groups and roles |
| **Microsoft Entra ID** | OIDC, single or allowlisted tenants | Security groups and app roles |
| **Keycloak** | OIDC | Groups and roles |
| **Generic OIDC** | OIDC discovery | Groups and roles |

- Declarative access rules map IdP groups or roles to Pulp groups and roles.
- Baseline, strict, and protected groups keep multiple providers from stripping
  each other's memberships.
- Repository-scoped administrators see only assigned repositories and route
  writes through the gateway.
- Domain/UPN allowlists, email-verification checks, and optional scheduled
  directory sync are built in.
- An admin preview shows the exact plan without writing to Pulp.

SSO is optional; the default login mode is Pulp's local session form. Start with
the [SSO runbook](docs/sso.md) for the gateway deployment, Pulp settings, Traefik
middlewares, provider registration, access rules, verification, and
troubleshooting.

## Documentation

| Guide | Contents |
| --- | --- |
| [User guide](docs/user-guide.md) | Every screen and workflow, with screenshots |
| [Installation](docs/installation.md) | Local stack, first admin, production build, Helm |
| [Configuration](docs/configuration.md) | `config.json`, auth modes, base paths, polling |
| [SSO runbook](docs/sso.md) | End-to-end OIDC setup for all supported providers |
| [Signing](docs/signing.md) | RPM metadata signing, keys, verification, rotation |
| [Telemetry](docs/telemetry.md) | Prompt-only anonymous heartbeat and data controls |
| [Privacy](docs/privacy.md) | Controller, subprocessors, retention, and rights |
| [Troubleshooting](docs/troubleshooting.md) | Common startup, auth, and content problems |
| [Developer guide](docs/developer/architecture.md) | Architecture, data layer, testing, gateway, Helm, releases |
| [Contributing](CONTRIBUTING.md) | Development workflow and review expectations |
| [Security](SECURITY.md) | Reporting and security model |

## Development

```sh
npm run typecheck
npm run lint
npm run format:check
npm run test:unit
npm run build
npm run check:bundle
npx playwright test
npm run test:gateway
```

See [Development](docs/developer/development.md) and
[Testing](docs/developer/testing.md) for the full workflow.

## Community

- Questions, bugs, and feature requests: open an issue.
- Security reports: follow [SECURITY.md](SECURITY.md); do not open a public
  issue for a vulnerability.
- Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md).
- Related ecosystem: [Pulp](https://pulpproject.org/),
  [Pulp Operator](https://github.com/pulp/pulp-operator),
  [Keycloak](https://www.keycloak.org/),
  [Microsoft Entra ID](https://www.microsoft.com/security/business/identity-access/microsoft-entra-id),
  [Google Workspace](https://workspace.google.com/), and
  [Traefik](https://traefik.io/).

If Tangerine is useful, a star helps other Pulp administrators find it.

## License

Apache License 2.0. See [LICENSE](LICENSE).
