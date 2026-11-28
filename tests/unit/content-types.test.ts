import assert from "node:assert/strict";
import test from "node:test";
import { contentTypeEntries } from "../../src/lib/content-types";

test("contentTypeEntries reads content endpoints from the API root", () => {
  const entries = contentTypeEntries({
    "content/file/files/": "/pulp/api/v3/content/file/files/",
    "content/rpm/packages/": "/pulp/api/v3/content/rpm/packages/",
    "repositories/": "/pulp/api/v3/repositories/",
  });

  assert.deepEqual(
    entries.map((entry) => ({ plugin: entry.plugin, type: entry.type })),
    [
      { plugin: "file", type: "files" },
      { plugin: "rpm", type: "packages" },
    ],
  );
});

test("contentTypeEntries handles missing roots and nested types", () => {
  assert.deepEqual(contentTypeEntries(undefined), []);
  assert.deepEqual(contentTypeEntries({}), []);

  const entries = contentTypeEntries({
    "content/python/python/": "/pulp/api/v3/content/python/python/",
    "content/core/artifact/": "/pulp/api/v3/content/core/artifact/",
  });
  assert.deepEqual(
    entries.map((entry) => entry.key),
    ["content/core/artifact/", "content/python/python/"],
  );
});
