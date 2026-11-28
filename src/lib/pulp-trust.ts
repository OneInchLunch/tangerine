import type { PulpTrustConfig } from "@/lib/config";

export type PulpTrustStatus = "ok" | "missing" | "unknown" | "not-applicable" | "not-required";

export interface PulpTrustSummary {
  status: PulpTrustStatus;
  ok: boolean | null;
  label: string;
  detail: string;
}

export type TlsState = "ok" | "missing" | "unknown";

/** Compare the inspected Pulp CR with the CA-bundle requirements. */
export function summarizePulpTrust(trust: PulpTrustConfig): PulpTrustSummary {
  if (!trust.required) {
    return {
      status: "not-required",
      ok: true,
      label: "Not required",
      detail: "This deployment relies on the system trust store.",
    };
  }
  if (!trust.known) {
    return {
      status: "unknown",
      ok: null,
      label: "Not evaluated",
      detail: "Install or upgrade with Helm to inspect the Pulp CR.",
    };
  }
  if (!trust.applicable) {
    return {
      status: "not-applicable",
      ok: null,
      label: "No Pulp CR",
      detail: "The Pulp Operator CR was not found in the release namespace.",
    };
  }
  if (!trust.mountTrustedCa) {
    return {
      status: "missing",
      ok: false,
      label: "Missing",
      detail: "The Pulp CR does not set spec.mount_trusted_ca: true.",
    };
  }
  if (!trust.configMapKey) {
    return {
      status: "missing",
      ok: false,
      label: "Missing",
      detail: "The Pulp CR does not set spec.mount_trusted_ca_configmap_key.",
    };
  }
  if (!trust.bundlePresent) {
    return {
      status: "missing",
      ok: false,
      label: "Missing",
      detail: `ConfigMap key ${trust.configMapKey} is missing or empty.`,
    };
  }
  const size =
    trust.bundleBytes && trust.bundleBytes > 0
      ? ` (${trust.bundleBytes.toLocaleString()} bytes)`
      : "";
  return {
    status: "ok",
    ok: true,
    label: "Configured",
    detail: `Mounted from ${trust.configMapKey}${size}.`,
  };
}

/** TLS state inferred from a configured https:// URL. */
export function httpsTlsState(value?: string | null): TlsState {
  if (!value) {
    return "unknown";
  }
  return value.startsWith("https://") ? "ok" : "missing";
}

/** TLS state inferred from the Pulp CR for internal services. */
export function trustTlsState(summary: PulpTrustSummary): TlsState {
  if (summary.status === "ok" || summary.status === "not-required") {
    return "ok";
  }
  if (summary.status === "missing") {
    return "missing";
  }
  return "unknown";
}
