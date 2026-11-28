import assert from "node:assert/strict";
import test from "node:test";
import { artifactDownloadUrl } from "../../src/lib/artifacts";

const href = "/pulp/api/v3/artifacts/01a20dae-b472-748d-bba2-510e191c1c26/";

test("artifactDownloadUrl uses the core artifact distribution and artifact UUID", () => {
  assert.equal(
    artifactDownloadUrl(
      "artifact/e3/b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      href,
      "https://pulp.example.com/pulp/content/",
    ),
    "https://pulp.example.com/pulp/content/01a20dae-b472-748d-bba2-510e191c1c26/",
  );
});

test("artifactDownloadUrl keeps an absolute file URL and refuses without a distribution", () => {
  assert.equal(
    artifactDownloadUrl("https://cdn.example.com/a.bin", href, undefined),
    "https://cdn.example.com/a.bin",
  );
  assert.equal(artifactDownloadUrl("artifact/e3/file", href, undefined), null);
  assert.equal(
    artifactDownloadUrl(undefined, href, "https://pulp.example.com/pulp/content/"),
    null,
  );
});
