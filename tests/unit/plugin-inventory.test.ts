import assert from "node:assert/strict";
import test from "node:test";
import { buildPluginInventory } from "../../src/lib/plugin-inventory";

const versions = [
  {
    component: "core",
    version: "3.123.0",
    package: "pulpcore",
    module: "pulpcore.app",
    domain_compatible: true,
  },
  {
    component: "file",
    version: "3.123.0",
    package: "pulp_file",
    module: "pulp_file.app",
    domain_compatible: true,
  },
  {
    component: "certguard",
    version: "3.123.0",
    package: "pulpcore",
    module: "pulpcore.app",
    domain_compatible: true,
  },
];

test("buildPluginInventory lists every non-core component with its usage", () => {
  const counts = new Map<string, number | undefined>([["file", 2]]);
  const rows = buildPluginInventory(versions, counts);
  assert.deepEqual(
    rows.map((row) => [row.component, row.repositoryCount, row.inUse]),
    [
      ["certguard", null, false],
      ["file", 2, true],
    ],
  );
  assert.equal(rows.find((row) => row.component === "file")?.name, "File");
});

test("buildPluginInventory treats a missing count as zero for content plugins", () => {
  const rows = buildPluginInventory([versions[1]], new Map());
  assert.equal(rows[0].repositoryCount, 0);
  assert.equal(rows[0].inUse, false);
});
