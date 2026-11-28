<h1 align="center">
  <img src="images/tangerine.svg" width="52" height="52" alt="Tangerine logo" />
  Tangerine
</h1>

<p align="center">
  <strong>A modern, full-admin web console for Pulp.</strong><br />
  Repositories, content, tasks, RBAC, and optional OIDC SSO — without forking Pulp.
</p>

<p align="center">
  <a href="https://pulpproject.org/"><img alt="Pulp 3.x" src="https://img.shields.io/badge/Pulp-3.x-2b6cb0?style=flat-square" /></a>
  <a href="sso.md"><img alt="SSO: OIDC, Google Workspace, Microsoft Entra ID, Keycloak" src="https://img.shields.io/badge/SSO-OIDC%20%7C%20Google%20%7C%20Entra%20%7C%20Keycloak-ea580c?style=flat-square" /></a>
  <a href="https://hub.docker.com/r/oneinchlunch/tangerine-ui"><img alt="Docker pulls" src="https://img.shields.io/docker/pulls/oneinchlunch/tangerine-ui?style=flat-square&amp;logo=docker" /></a>
  <a href="https://github.com/OneInchLunch/tangerine/blob/main/LICENSE"><img alt="Apache-2.0 license" src="https://img.shields.io/github/license/OneInchLunch/tangerine?style=flat-square" /></a>
</p>

<p align="center">
  <a href="installation.md">Install</a> ·
  <a href="user-guide.md">User guide</a> ·
  <a href="sso.md">SSO</a> ·
  <a href="privacy.md">Privacy</a> ·
  <a href="developer/architecture.md">Developer guide</a>
</p>

Tangerine is a static React single-page application that talks directly to the
Pulp REST API from the browser. It has no backend of its own and runs on the same
origin as Pulp:

```text
https://pulp.example.com/ui/     -> Tangerine (static files)
https://pulp.example.com/pulp/   -> Pulp API and content app
```

Because the UI and API share an origin, Pulp's normal session cookie and CSRF
handling work without cross-site tricks. The optional SSO gateway is a separate
Python service that brokers OpenID Connect for stock Pulp.

<p align="center">
  <img src="images/dashboard.webp" alt="Tangerine dashboard" width="100%" />
</p>

## Why Tangerine?

- **The whole admin workflow** — repositories, remotes, distributions,
  publications, content, artifacts, tasks, Pulp Services, operations, RBAC,
  signing, and import/export in one console.
- **SSO for stock Pulp** — optional OIDC gateway for Google Workspace, Microsoft
  Entra ID, Keycloak, or generic OIDC, with declarative access rules and
  repository-scoped administrators.
- **Plugin-aware** — discovers the installed plugin set, groups versioned
  packages, and surfaces OSV vulnerability badges.
- **Same-origin security** — Pulp session cookies and CSRF work normally;
  credentials are never stored in browser storage.
- **Deploy your way** — static nginx image, Docker Compose, Helm/Traefik,
  external PostgreSQL, and S3-compatible object storage.

## Who it's for

Pulp administrators, platform and repository teams, and self-hosted operators
who want a faster admin surface and a supported SSO path for stock Pulp.

## Start here

- [Installation](installation.md) — local stack, first admin, production image,
  Helm.
- [User guide](user-guide.md) — every screen and workflow, with screenshots.
- [Telemetry](telemetry.md) — the optional prompt-only anonymous heartbeat.
- [Privacy](privacy.md) — controller, legal bases, subprocessors, retention, and
  your rights.
- [Single sign-on](sso.md) — the full OIDC gateway runbook.
- [Developer guide](developer/architecture.md) — architecture, data layer,
  testing, gateway, Helm, and releases.

## What it does

- **Repositories, remotes, distributions, publications** — create and manage
  Pulp content sources and endpoints across the installed plugins.
- **Plugins & Content** — plugin cards, content-type discovery, package/version
  grouping, uploads, and OSV vulnerability badges.
- **Artifacts** — stored files with checksums and core artifact downloads.
- **Tasks and Pulp Services** — task state and cancellation, application workers,
  and a read-only Pulp pod view when the optional agent is deployed.
- **Operations** — orphan cleanup, repair, reclaim, schedules, and import/export.
- **RBAC** — users, groups, roles, object roles, and custom roles.
- **Signing** — RPM metadata signing and signing-service inventory.
- **API admin** — a schema-driven request console for the long tail.
- **SSO** — optional Google, Microsoft Entra ID, Keycloak, or generic OIDC login
  through the Tangerine gateway.

Curated coverage includes File, RPM, Debian, Python, Container, Ansible, Gem,
Maven, NPM, and Hugging Face repositories, plus core, certguard, and the
installed-plugin inventory.

## SSO that works with stock Pulp

| Provider | Login | Access rules |
| --- | --- | --- |
| **Google Workspace** | OIDC, optional hosted-domain policy | Groups and roles |
| **Microsoft Entra ID** | OIDC, single or allowlisted tenants | Security groups and app roles |
| **Keycloak** | OIDC | Groups and roles |
| **Generic OIDC** | OIDC discovery | Groups and roles |

Declarative rules map IdP groups or roles to Pulp RBAC, with baseline/strict
membership, repository-scoped administrators, domain allowlists, and an admin
preview that writes nothing. The gateway is optional; Pulp's local password
login remains available. See the [SSO runbook](sso.md).

## Quick start

```sh
docker compose up -d
docker compose exec pulp pulpcore-manager reset-admin-password --password admin
npm install
npm run dev
```

Open <http://127.0.0.1:5173/ui/> and sign in as `admin` / `admin`.

See [Installation](installation.md) for production images, Helm, and Pulp
settings.

## Privacy

Telemetry is disabled unless the deployment renders the agent with
`telemetry.mode: prompt`, and nothing is sent until an administrator reviews the
notice and allows it. The full policy is available in the app and at
[Privacy](privacy.md).

## Community

- Questions, bugs, and feature requests: open an issue.
- Security reports: follow the [security policy](https://github.com/OneInchLunch/tangerine/blob/main/SECURITY.md).
- Contributions: see [CONTRIBUTING](https://github.com/OneInchLunch/tangerine/blob/main/CONTRIBUTING.md).
- Related ecosystem: [Pulp](https://pulpproject.org/),
  [Pulp Operator](https://github.com/pulp/pulp-operator),
  [Keycloak](https://www.keycloak.org/),
  [Microsoft Entra ID](https://www.microsoft.com/security/business/identity-access/microsoft-entra-id),
  [Google Workspace](https://workspace.google.com/), and
  [Traefik](https://traefik.io/).
