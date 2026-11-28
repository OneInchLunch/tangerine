# Changelog

## Unreleased

- Default telemetry to `prompt`: the agent is deployed but sends nothing until
  an administrator allows it.
- Remove the auto-consent `enabled` mode; only `prompt` and `disabled` remain.
- Embed the full privacy policy in the consent dialog and Settings, add the
  administrator-authority confirmation, and bump the consent version to
  `2026-11-26-v2`.
- Publish the agent as `oneinchlunch/tangerine-telemetry-agent`; the collector
  server, chart, database, and Grafana stay private.
- Move the collector source and deployment to the private
  private collector repository. This chart still deploys only the
  agent.
- Default the collector endpoint and privacy URL to the public collector and
  `https://docs.oneinchlunch.com/privacy/`.

## 0.3.0

- Add an optional, opt-in anonymous heartbeat agent with a same-origin
  `/telemetry` Ingress path.
- Add the first-run consent notice, exact payload preview, Settings -> Telemetry
  controls, send-now, and signed server-side deletion.
- Add `telemetry.mode`, `telemetry.endpoint`, `telemetry.environment`, the
  telemetry image, PVC, NetworkPolicy, and pulpcore version/plugin facts.
- Default telemetry to disabled; no agent is rendered and no data is sent until
  an operator chooses `prompt` or `enabled`.
- Publish the telemetry image as `oneinchlunch/tangerine-telemetry`.

## 0.2.4

- Add maintainer-only RPM repository metadata signing (`metadata_signing_service`).
- Repository-scoped admins lose direct repository write permissions; repository
  writes and auto-publish go through the gateway scope endpoints.
- Fix signing visibility for local Pulp staff sessions; repository-scoped gateway
  admins stay excluded.
- Publish the UI image as `oneinchlunch/tangerine-ui:0.1.4`.

## 0.2.1

- Default UI `replicaCount` is now 1.
- Stop the top bar moving when the browser overscrolls past the page top.
- Publish the UI image as `oneinchlunch/tangerine-ui:0.1.1`.

## 0.2.0

- Add image defaults for the Docker Hub repositories `oneinchlunch/tangerine-ui`
  and `oneinchlunch/tangerine-gateway`.
- Document the companion `pulp` chart and the cert-manager certificate split for
  hosts shared with Pulp.
- Fix the SSO notes: Pulp Operator takes `spec.custom_pulp_settings`, and the
  registry paths need their own Ingress before the forwardAuth middlewares are
  attached.
- Add Artifact Hub metadata.

## 0.1.1

- Initial published chart: static UI, optional SSO gateway, internal or external
  PostgreSQL, install/update Jobs, and Traefik middlewares.
