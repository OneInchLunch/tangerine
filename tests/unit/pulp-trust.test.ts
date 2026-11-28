import assert from "node:assert/strict";
import test from "node:test";
import type { PulpTrustConfig } from "../../src/lib/config";
import {
  checkpointUnavailableReason,
  isOnDemandContentPolicy,
} from "../../src/lib/repository-policy";
import { httpsTlsState, summarizePulpTrust, trustTlsState } from "../../src/lib/pulp-trust";

const baseTrust: PulpTrustConfig = {
  known: true,
  applicable: true,
  required: true,
  mountTrustedCa: true,
  configMapKey: "pulp-trusted-ca:ca.crt",
  bundlePresent: true,
  bundleBytes: 4096,
};

test("on-demand and streamed policies block checkpoints", () => {
  assert.equal(isOnDemandContentPolicy("on_demand"), true);
  assert.equal(isOnDemandContentPolicy("streamed"), true);
  assert.equal(isOnDemandContentPolicy("immediate"), false);
  assert.equal(isOnDemandContentPolicy(undefined), false);
  assert.match(checkpointUnavailableReason("on_demand") ?? "", /on-demand/);
  assert.match(checkpointUnavailableReason("streamed") ?? "", /streamed/);
  assert.equal(checkpointUnavailableReason("immediate"), undefined);
});

test("Pulp trust summarizes a configured CA bundle", () => {
  const summary = summarizePulpTrust(baseTrust);
  assert.equal(summary.status, "ok");
  assert.equal(summary.ok, true);
  assert.match(summary.detail, /pulp-trusted-ca:ca\.crt/);
  assert.equal(trustTlsState(summary), "ok");
});

test("Pulp trust distinguishes missing, unknown, and not applicable", () => {
  assert.equal(summarizePulpTrust({ ...baseTrust, mountTrustedCa: false }).status, "missing");
  assert.equal(summarizePulpTrust({ ...baseTrust, configMapKey: null }).status, "missing");
  assert.equal(summarizePulpTrust({ ...baseTrust, bundlePresent: false }).status, "missing");
  assert.equal(summarizePulpTrust({ ...baseTrust, known: false }).status, "unknown");
  assert.equal(summarizePulpTrust({ ...baseTrust, applicable: false }).status, "not-applicable");
  assert.equal(summarizePulpTrust({ ...baseTrust, required: false }).status, "not-required");
});

test("httpsTlsState only accepts https URLs", () => {
  assert.equal(httpsTlsState("https://pulp.example.test"), "ok");
  assert.equal(httpsTlsState("http://pulp.example.test"), "missing");
  assert.equal(httpsTlsState(null), "unknown");
  assert.equal(httpsTlsState(""), "unknown");
});
