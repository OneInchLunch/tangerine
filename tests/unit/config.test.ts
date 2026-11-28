import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_CONFIG, normalizeConfig } from "../../src/lib/config";

test("normalizeConfig keeps session mode and local login by default", () => {
  const config = normalizeConfig({});
  assert.equal(config.authMode, "session");
  assert.equal(config.passwordLoginEnabled, true);
  assert.equal(config.ssoManagedGroup, null);
  assert.equal(config.gatewayBasePath, "/sso/");
  assert.equal(config.uiBasePath, "/ui/");
  assert.equal(config.apiBasePath, "/pulp/api/v3/");
  assert.equal(config.pollIntervalMs, DEFAULT_CONFIG.pollIntervalMs);
});

test("normalizeConfig normalizes base paths with a trailing slash", () => {
  const config = normalizeConfig({
    uiBasePath: "ui",
    apiBasePath: "/pulp/api/v3",
    gatewayBasePath: "sso",
  });
  assert.equal(config.uiBasePath, "/ui/");
  assert.equal(config.apiBasePath, "/pulp/api/v3/");
  assert.equal(config.gatewayBasePath, "/sso/");
});

test("normalizeConfig accepts the three supported auth modes", () => {
  assert.equal(normalizeConfig({ authMode: "session" }).authMode, "session");
  assert.equal(normalizeConfig({ authMode: "external" }).authMode, "external");
  assert.equal(normalizeConfig({ authMode: "gateway" }).authMode, "gateway");
});

test("normalizeConfig treats unknown auth modes as session", () => {
  const config = normalizeConfig({ authMode: "oidc" as never });
  assert.equal(config.authMode, "session");
});

test("normalizeConfig preserves the external login URI", () => {
  const config = normalizeConfig({ authMode: "external", externalLoginUri: "/oauth2/start" });
  assert.equal(config.externalLoginUri, "/oauth2/start");
  assert.equal(normalizeConfig({ externalLoginUri: "  " }).externalLoginUri, null);
});

test("normalizeConfig honours passwordLoginEnabled: false", () => {
  assert.equal(normalizeConfig({ passwordLoginEnabled: false }).passwordLoginEnabled, false);
});

test("normalizeConfig trims the managed group name", () => {
  assert.equal(
    normalizeConfig({ ssoManagedGroup: "  sso-managed  " }).ssoManagedGroup,
    "sso-managed",
  );
  assert.equal(normalizeConfig({ ssoManagedGroup: "" }).ssoManagedGroup, null);
});

test("normalizeConfig clamps the poll interval", () => {
  assert.equal(
    normalizeConfig({ pollIntervalMs: 120 }).pollIntervalMs,
    DEFAULT_CONFIG.pollIntervalMs,
  );
  assert.equal(normalizeConfig({ pollIntervalMs: 5000 }).pollIntervalMs, 5000);
});

test("normalizeConfig derives telemetry from its mode", () => {
  const prompt = normalizeConfig({
    telemetry: { mode: "prompt", enabled: false, privacyUrl: "  https://example.test/privacy  " },
  });
  assert.equal(prompt.telemetry.mode, "prompt");
  assert.equal(prompt.telemetry.enabled, true);
  assert.equal(prompt.telemetry.privacyUrl, "https://example.test/privacy");

  const disabled = normalizeConfig({
    telemetry: { mode: "disabled", enabled: true, privacyUrl: null },
  });
  assert.equal(disabled.telemetry.mode, "disabled");
  assert.equal(disabled.telemetry.enabled, false);
});

test("normalizeConfig defaults the Pulp trust check to unknown", () => {
  const trust = normalizeConfig({}).pulpTrust;
  assert.equal(trust.known, false);
  assert.equal(trust.applicable, false);
  assert.equal(trust.required, true);
  assert.equal(trust.mountTrustedCa, false);
  assert.equal(trust.configMapKey, null);
  assert.equal(trust.bundlePresent, false);
  assert.equal(trust.bundleBytes, null);
});

test("normalizeConfig normalizes the Pulp trust block", () => {
  const trust = normalizeConfig({
    pulpTrust: {
      known: true,
      applicable: true,
      required: false,
      mountTrustedCa: true,
      configMapKey: "  pulp-trusted-ca:ca.crt  ",
      bundlePresent: true,
      bundleBytes: 2048,
    },
  }).pulpTrust;
  assert.equal(trust.known, true);
  assert.equal(trust.applicable, true);
  assert.equal(trust.required, false);
  assert.equal(trust.mountTrustedCa, true);
  assert.equal(trust.configMapKey, "pulp-trusted-ca:ca.crt");
  assert.equal(trust.bundlePresent, true);
  assert.equal(trust.bundleBytes, 2048);

  const invalid = normalizeConfig({
    pulpTrust: { bundleBytes: -1, configMapKey: " ", known: "yes" } as never,
  }).pulpTrust;
  assert.equal(invalid.known, false);
  assert.equal(invalid.configMapKey, null);
  assert.equal(invalid.bundleBytes, null);
  assert.equal(invalid.required, true);
});

test("normalizeConfig treats enabled and unknown telemetry modes as disabled", () => {
  const enabled = normalizeConfig({
    telemetry: { mode: "enabled" as never, enabled: true, privacyUrl: null },
  });
  assert.equal(enabled.telemetry.mode, "disabled");
  assert.equal(enabled.telemetry.enabled, false);

  const config = normalizeConfig({
    telemetry: { mode: "sometimes" as never, enabled: true, privacyUrl: null },
  });
  assert.equal(config.telemetry.mode, "disabled");
  assert.equal(config.telemetry.enabled, false);
});

test("normalizeConfig keeps only known Pulp storage backends", () => {
  const s3 = normalizeConfig({
    pulpStorage: { known: true, backend: "s3" },
  }).pulpStorage;
  assert.equal(s3.known, true);
  assert.equal(s3.backend, "s3");

  const unknown = normalizeConfig({
    pulpStorage: { known: true, backend: "ceph" as never },
  }).pulpStorage;
  assert.equal(unknown.known, false);
  assert.equal(unknown.backend, "unknown");

  const notKnown = normalizeConfig({
    pulpStorage: { known: "yes" as never, backend: "file" },
  }).pulpStorage;
  assert.equal(notKnown.known, false);
  assert.equal(notKnown.backend, "file");
});
