# Tangerine telemetry privacy policy

**Effective:** 26 November 2026
**Version:** 2026-11-26-v2

Tangerine can send an optional, anonymous daily heartbeat to the project
maintainers. It is off until an administrator of the installation explicitly
allows it. This policy explains what is sent, why, how long it is kept, and the
rights you have.

## Controller

The controller is **Amir Mrkonjic**, Germany.

Privacy contact: **privacy@oneinchlunch.com**

## Scope

This policy covers the telemetry agent that runs inside a Tangerine installation
and the collector at `https://tel-d913dj1dasf11f3.oneinchlunch.com`. It does not
cover the Tangerine UI, the Pulp API, or any content stored in Pulp.

## What is collected

Each heartbeat contains:

- a random installation identifier and the installation's public signing key
- the Tangerine version, Helm chart version, and build identifier
- the deployment shape: Helm/Kubernetes, authentication mode, whether the SSO
  gateway is enabled, the UI replica count, operating system, architecture, and
  the `dev`/`prod` environment label
- the Pulp core version, the names and versions of installed Pulp plugins, and
  whether Pulp domains are enabled
- the consent notice version and the time consent was granted
- heartbeat timestamps

The collector processes the client IP address transiently to rate-limit
requests. It stores only a keyed HMAC of the address for the rate-limit window;
the raw address is not stored. Access logs that would contain client IP
addresses are disabled for the collector.

The heartbeat **never** contains hostnames, URLs, IP addresses, repository or
package names, usernames, email addresses, group or role names,
identity-provider tenant identifiers, Pulp object identifiers, search terms,
query strings, or the contents of a Pulp installation.

## Purposes and legal basis

The heartbeat is used to understand which Tangerine, chart, Pulp, and plugin
versions and deployment shapes are in use, so development and support can be
prioritised.

- **Consent** (Article 6(1)(a) GDPR) is the legal basis for the heartbeat.
- **Legitimate interests** (Article 6(1)(f) GDPR) is the legal basis for
  transient IP processing used for security, rate limiting, and abuse
  prevention.
- Providing telemetry is voluntary and is not a condition of using Tangerine.
- There is no automated decision-making, profiling, sale, or sharing for
  advertising.

## Consent and withdrawal

Nothing is sent until an administrator reviews the notice and selects **Allow
anonymous usage**. The administrator confirms that they are authorised to
consent on behalf of the installation.

Consent is recorded with its version and time. If the notice or this policy
changes materially, the consent version is increased and the administrator is
asked again.

An administrator can withdraw consent at any time in **Settings → Telemetry**
by selecting **Turn off**. Withdrawal stops future sends. **Delete my data**
in the same section requests erasure of the heartbeats already sent and resets
the installation identity. You can also contact
[privacy@oneinchlunch.com](mailto:privacy@oneinchlunch.com).

## Recipients and subprocessors

The heartbeat is stored on infrastructure operated by:

| Provider | Purpose | Location |
| --- | --- | --- |
| Hetzner Online GmbH | Collector hosting, PostgreSQL, encrypted backups | EU |
| GitHub, Inc. | Source, releases, documentation and this policy page, issue tracker | US |
| Namecheap, Inc. | Domain registration and DNS | US |
| Google LLC (Gmail) | Privacy and security correspondence | US |

No other third party receives the heartbeat. GitHub receives access data when
you visit the documentation or this policy and any data you choose to post in
public issues. Google receives emails sent to the privacy contact. Namecheap
provides domain registration and DNS; it does not receive heartbeat content.

Hetzner processes data under a data processing agreement. Where a provider
processes personal data outside the EEA, transfers rely on an adequacy
decision, the EU-US Data Privacy Framework, or standard contractual clauses as
applicable. You can request a copy of the applicable safeguards from the
privacy contact.

## Retention

- Heartbeats are retained for up to **13 months**.
- Instances that have not been seen within the retention window are removed;
  their heartbeats are deleted with them.
- Rate-limit HMAC buckets are retained for up to **2 days**.
- Encrypted database backups are retained for the backup rotation period and
  then expire. Deletion requests apply to live data; backups are not used to
  reintroduce deleted data into the live service.

## Your rights

You have the right to:

- access the personal data we hold about you
- rectify inaccurate data
- erase data
- restrict processing
- object to processing based on legitimate interests
- receive data you provided in a portable format
- withdraw consent at any time
- lodge a complaint with a supervisory authority

Contact [privacy@oneinchlunch.com](mailto:privacy@oneinchlunch.com) to exercise
these rights. We respond within one month and may extend that period by up to
two further months for complex requests. We may ask for information needed to
verify the request.

You can complain to the competent data protection supervisory authority,
particularly in the Member State of your habitual residence, place of work, or
the place of the alleged infringement. The controller is established in
Germany.

## Security

Heartbeats are sent over TLS and signed with an Ed25519 key that stays in the
installation. The collector stores only the public key. The database uses TLS
with certificate verification, encrypted backups, least-privilege access, and
retention controls. The public collector exposes only the telemetry API,
liveness, and readiness endpoints.

## Cookies and local storage

The Tangerine UI uses a session-scoped `sessionStorage` flag to remember that an
administrator dismissed the telemetry banner. It does not use tracking cookies
or third-party analytics.

## Children

Tangerine is an administrator tool and is not directed at children. The
heartbeat is not intended to collect data about children.

## Changes

This policy is versioned. Material changes increase the consent version and
require a new consent decision before heartbeats continue. Older versions are
retained with the release history.

## Contact

Questions, requests, and complaints:
[privacy@oneinchlunch.com](mailto:privacy@oneinchlunch.com).
