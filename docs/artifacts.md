# Artifacts

An artifact is the stored file behind a content unit. Pulp addresses artifacts by
checksum, so identical uploads share one file. The **Artifacts** page lists the
combined `/artifacts/` endpoint for every plugin.

| Column | What it shows |
| --- | --- |
| Artifact | The stored object key and the SHA-256 digest |
| Size | Stored size reported by Pulp |
| Checksums | MD5 and SHA-1 digests, with the full value in the tooltip |
| Created | When Pulp first stored the artifact |
| Download | Present only when Pulp serves artifacts through its core artifact distribution |

The `file` field on `/artifacts/` is a storage key, not a URL. On filesystem
storage Pulp exposes the singleton `core.artifacts` distribution, and the page
links to it by artifact UUID. Object-storage backends (S3 or Azure Blob) have no
artifact distribution, so the path is shown as text and the page explains that
the object must be retrieved from the storage backend.

Use the search box to filter the loaded page by path or checksum. Pulp does not
expose a `__contains` filter for artifact checksums, so the filter applies to the
current page instead of the whole collection. Change the page size or page
through the list to inspect more artifacts.

## When to use it

- Confirm that a sync or upload actually stored a file.
- Compare checksums when the same package exists in several repositories.
- Find the artifact behind a content unit before deleting content or running
  orphan cleanup.

Artifact deletion is not offered directly. Remove the content unit that owns the
artifact, then run orphan cleanup from [Operations](operations.md) when Pulp's
`ORPHAN_PROTECTION_TIME` has elapsed.
