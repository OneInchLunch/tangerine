import assert from "node:assert/strict";
import test from "node:test";
import {
  CONTENT_GUARDS,
  contentGuardDefinition,
  contentGuardIdFromHref,
  contentGuardLabel,
} from "../../src/lib/content-guards";

test("content guard ids come from the href component and type", () => {
  assert.equal(
    contentGuardIdFromHref("/pulp/api/v3/contentguards/core/content_redirect/1/"),
    "core.content_redirect",
  );
  assert.equal(
    contentGuardIdFromHref("/pulp/api/v3/contentguards/certguard/x509/2/"),
    "certguard.x509",
  );
  assert.equal(contentGuardIdFromHref(undefined), "unknown");
});

test("content guard labels cover creatable and existing-only types", () => {
  assert.equal(contentGuardLabel("core.envvar_header"), "Environment header");
  assert.equal(contentGuardLabel("core.composite"), "Composite");
  assert.equal(contentGuardLabel("core.unknown"), "core.unknown");
});

test("creatable guard definitions point at their plugin endpoints", () => {
  assert.deepEqual(
    CONTENT_GUARDS.map((guard) => guard.apiPath),
    [
      "contentguards/core/content_redirect/",
      "contentguards/core/envvar_header/",
      "contentguards/certguard/x509/",
      "contentguards/certguard/rhsm/",
    ],
  );
  const x509 = contentGuardDefinition("certguard.x509");
  assert.equal(x509?.fields[0]?.key, "ca_certificate");
  assert.equal(x509?.fields[0]?.type, "text-area");
});
