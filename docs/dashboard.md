# Dashboard

![Dashboard with counts, recent tasks, and system health](images/dashboard.webp)

The dashboard is the landing page after sign-in and answers three questions: how much content this
installation holds, what has run recently, and whether the services behind Pulp are healthy.

## Counts

The four tiles across the top are live totals from Pulp:

| Tile | Source |
| --- | --- |
| Repositories | Combined `/repositories/` count across every installed plugin |
| Remotes | Combined `/remotes/` count |
| Distributions | Combined `/distributions/` count |
| Online workers | Workers that reported a heartbeat inside Pulp's worker TTL |

Clicking a tile is not required to drill in — the sidebar links to the same lists. The counts
refresh on the configured poll interval (3 seconds by default) and whenever you press **Refresh**.

## Recent tasks

The recent tasks card lists the newest work across the whole installation, formatted with readable
names such as *Publish repository (File)* or *Update repository content* instead of raw task
imports. Each row shows the state badge, when the task started, and its duration.

- Select a row to open the full task detail, including progress reports and created resources.
- **View all** opens the Tasks screen with the same data plus search and state filtering.
- Rows appear here for every asynchronous operation, including ones started from the CLI or another
  client — the dashboard is not limited to actions taken in Tangerine.

See [Tasks](tasks.md) for the detail view and cancellation.

## System health

The health card performs independent checks and reports each one separately:

| Check | Meaning |
| --- | --- |
| REST API | The `status/` endpoint answered. If this is unreachable, the whole page falls back to an error state. |
| Database | Pulp's PostgreSQL connection. |
| Redis | The cache/broker connection. "Not configured" means the deployment runs without `CACHE_ENABLED`; that is valid for small installs but disables some task coordination. |
| Workers | At least one worker is online. Zero online workers means tasks will queue and never start. |
| Content apps | At least one content app is online. Without one, distributions still exist but clients cannot download content. |

A red row is not automatically an error in Tangerine: it mirrors what Pulp reported. If Redis is
red but tasks still run, the deployment may simply not use the cache.

**Inspect workers** jumps to the worker inventory, where you can see heartbeats, current task, and
the plugin versions each worker loaded.

## Transport security

The **Transport security** card adds a TLS check to each Pulp service. The REST API and content
app rows use the browser-visible URL scheme (`https://` versus `http://`). Pulp's status API does
not report TLS state for PostgreSQL, Redis, or S3, so those rows, plus workers, reflect the Pulp
Operator CR's trusted CA bundle instead.

Tangerine reads the Pulp CR during `helm upgrade`:

- `spec.mount_trusted_ca: true`
- `spec.mount_trusted_ca_configmap_key: "configmap-name:key"`

The named ConfigMap must exist in the Pulp namespace and contain a non-empty bundle under the
named key. A red card lists the exact fields to set. `helm template` and GitOps renders cannot use
Helm's `lookup`, so they show the check as **No Pulp CR** rather than a false failure. A
deployment without the Pulp Operator CR (for example an all-in-one Pulp deployment) shows the same
neutral result.

## Task health

The task-health card summarizes the last seven days without hiding failures:

- failure rate across all tasks created in the window,
- failed-task count and the number of tasks currently active,
- the three most recent failures, each linking to its task detail,
- **View failed tasks**, which opens the task list with `?filter=failed`.

The counts come from two lightweight Pulp queries (`limit=1` plus `fields=pulp_href`) because Pulp
has no aggregation endpoint. Cancelled tasks are not counted as failures. Repository-scoped
sessions do not receive task data, so the card explains that task history is unavailable.

## Storage and components

Scrolling down reveals three more cards:

- **Storage** names the backend Pulp is using (local filesystem, S3 object storage, or Azure Blob
  storage) and shows artifact storage usage when the backend exposes metrics. Object-storage
  backends display "Usage metrics are not exposed by this object-storage backend" rather than
  inventing a number.
- **Components** lists every plugin the API reports, with version badges. This is the fastest way
  to confirm which plugins a deployment actually loaded before you look for a screen that depends
  on one.
- **Task health** is described above.

For the merged plugin inventory and content browser, use
[Plugins & Content](content.md).

---

Next: [Repositories](repositories.md)
