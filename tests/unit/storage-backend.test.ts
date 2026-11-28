import assert from "node:assert/strict";
import test from "node:test";
import { summarizeStorageBackend } from "../../src/lib/storage-backend";

test("uses the configured backend when the chart inspected the Pulp CR", () => {
  assert.equal(
    summarizeStorageBackend({ known: true, backend: "s3" }, undefined).label,
    "S3 object storage",
  );
  assert.equal(
    summarizeStorageBackend({ known: true, backend: "azure" }, undefined).label,
    "Azure Blob storage",
  );
  assert.equal(
    summarizeStorageBackend({ known: true, backend: "file" }, undefined).label,
    "Local filesystem",
  );
});

test("falls back to Pulp storage metrics when the backend is unknown", () => {
  const filesystem = summarizeStorageBackend(
    { known: false, backend: "unknown" },
    { storage: { total: 100, used: 50, free: 50 } },
  );
  assert.equal(filesystem.label, "Local filesystem");
  assert.equal(filesystem.objectStorage, false);

  const object = summarizeStorageBackend(
    { known: false, backend: "unknown" },
    { storage: { total: null, used: 0, free: null } },
  );
  assert.equal(object.label, "Object storage");
  assert.equal(object.objectStorage, true);

  assert.equal(
    summarizeStorageBackend({ known: false, backend: "unknown" }, undefined).label,
    "Unknown",
  );
});
