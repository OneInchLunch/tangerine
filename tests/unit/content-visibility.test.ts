import assert from "node:assert/strict";
import test from "node:test";
import { pluginIsVisible } from "../../src/lib/content-visibility";

test("plugins with a repository stay visible even without content", () => {
  assert.equal(pluginIsVisible({ repositoryCount: 2, contentCounts: [0, 0] }), true);
});

test("plugins without repositories stay visible when they have content", () => {
  assert.equal(pluginIsVisible({ repositoryCount: 0, contentCounts: [3] }), true);
});

test("plugins with neither content nor repositories are hidden", () => {
  assert.equal(pluginIsVisible({ repositoryCount: 0, contentCounts: [0, 0] }), false);
  assert.equal(pluginIsVisible({ repositoryCount: 0, contentCounts: [] }), false);
});

test("unknown counts keep plugins visible", () => {
  assert.equal(pluginIsVisible({ repositoryCount: undefined, contentCounts: [0] }), true);
  assert.equal(pluginIsVisible({ repositoryCount: 0, contentCounts: [undefined] }), true);
  assert.equal(pluginIsVisible({ repositoryCount: 0, contentCounts: [0, undefined] }), true);
});
