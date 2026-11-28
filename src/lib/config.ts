export type AuthMode = "session" | "external" | "gateway";
export type TelemetryMode = "prompt" | "disabled";

export interface TelemetryConfig {
  enabled: boolean;
  mode: TelemetryMode;
  privacyUrl: string | null;
}

/**
 * Result of the Helm-time inspection of the Pulp Operator CR. `known` is false
 * under `helm template`/GitOps, and `applicable` is false when no Pulp CR is
 * installed (for example an all-in-one Pulp deployment).
 */
export interface PulpTrustConfig {
  known: boolean;
  applicable: boolean;
  required: boolean;
  mountTrustedCa: boolean;
  configMapKey: string | null;
  bundlePresent: boolean;
  bundleBytes: number | null;
}

export type PulpStorageBackend = "file" | "s3" | "azure" | "unknown";

/**
 * Pulp Operator CR storage backend rendered by the Helm chart. `known` is
 * false under `helm template`/GitOps or when no Pulp CR is installed.
 */
export interface PulpStorageConfig {
  known: boolean;
  backend: PulpStorageBackend;
}

export interface AppConfig {
  apiBasePath: string;
  uiBasePath: string;
  authMode: AuthMode;
  externalLoginUri: string | null;
  /** Base path of the Tangerine SSO gateway, e.g. `/sso/`. */
  gatewayBasePath: string;
  /** Whether the username/password form is offered alongside SSO. */
  passwordLoginEnabled: boolean;
  /**
   * Pulp group whose members are provisioned by the identity provider. When
   * set, password management is hidden for those accounts.
   */
  ssoManagedGroup: string | null;
  pollIntervalMs: number;
  extraVersion: string;
  /** Optional anonymous heartbeat agent. Disabled unless the chart enables it. */
  telemetry: TelemetryConfig;
  /** Pulp CR trusted-CA inspection rendered by the Helm chart. */
  pulpTrust: PulpTrustConfig;
  /** Pulp CR storage backend rendered by the Helm chart. */
  pulpStorage: PulpStorageConfig;
}

export const DEFAULT_CONFIG: AppConfig = {
  apiBasePath: "/pulp/api/v3/",
  uiBasePath: "/ui/",
  authMode: "session",
  externalLoginUri: null,
  gatewayBasePath: "/sso/",
  passwordLoginEnabled: true,
  ssoManagedGroup: null,
  pollIntervalMs: 3000,
  extraVersion: "",
  telemetry: {
    enabled: false,
    mode: "disabled",
    privacyUrl: null,
  },
  pulpTrust: {
    known: false,
    applicable: false,
    required: true,
    mountTrustedCa: false,
    configMapKey: null,
    bundlePresent: false,
    bundleBytes: null,
  },
  pulpStorage: {
    known: false,
    backend: "unknown",
  },
};

function normalizeBasePath(value: string): string {
  if (!value.startsWith("/")) {
    value = `/${value}`;
  }
  return value.endsWith("/") ? value : `${value}/`;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Apply defaults, clamping, and safe-value filtering to runtime config. */
export function normalizeConfig(input: Partial<AppConfig>): AppConfig {
  const authMode: AuthMode =
    input.authMode === "external"
      ? "external"
      : input.authMode === "gateway"
        ? "gateway"
        : "session";
  const telemetryInput = input.telemetry as Partial<TelemetryConfig> | undefined;
  const telemetryMode: TelemetryMode = telemetryInput?.mode === "prompt" ? "prompt" : "disabled";
  const trustInput = input.pulpTrust as Partial<PulpTrustConfig> | undefined;
  const storageInput = input.pulpStorage as Partial<PulpStorageConfig> | undefined;
  const storageBackend: PulpStorageBackend =
    storageInput?.backend === "file" ||
    storageInput?.backend === "s3" ||
    storageInput?.backend === "azure"
      ? storageInput.backend
      : "unknown";

  return {
    ...DEFAULT_CONFIG,
    ...input,
    apiBasePath: normalizeBasePath(input.apiBasePath ?? DEFAULT_CONFIG.apiBasePath),
    uiBasePath: normalizeBasePath(input.uiBasePath ?? DEFAULT_CONFIG.uiBasePath),
    authMode,
    externalLoginUri: optionalString(input.externalLoginUri),
    gatewayBasePath: normalizeBasePath(input.gatewayBasePath ?? DEFAULT_CONFIG.gatewayBasePath),
    passwordLoginEnabled: input.passwordLoginEnabled !== false,
    ssoManagedGroup: optionalString(input.ssoManagedGroup),
    pollIntervalMs:
      typeof input.pollIntervalMs === "number" && input.pollIntervalMs >= 500
        ? input.pollIntervalMs
        : DEFAULT_CONFIG.pollIntervalMs,
    telemetry: {
      enabled: telemetryMode !== "disabled",
      mode: telemetryMode,
      privacyUrl: optionalString(telemetryInput?.privacyUrl),
    },
    pulpTrust: {
      known: trustInput?.known === true,
      applicable: trustInput?.applicable === true,
      required: trustInput?.required !== false,
      mountTrustedCa: trustInput?.mountTrustedCa === true,
      configMapKey: optionalString(trustInput?.configMapKey),
      bundlePresent: trustInput?.bundlePresent === true,
      bundleBytes:
        typeof trustInput?.bundleBytes === "number" && trustInput.bundleBytes >= 0
          ? trustInput.bundleBytes
          : null,
    },
    pulpStorage: {
      known: storageInput?.known === true && storageBackend !== "unknown",
      backend: storageBackend,
    },
  };
}

let configPromise: Promise<AppConfig> | null = null;

export function loadConfig(): Promise<AppConfig> {
  configPromise ??= fetch(`${import.meta.env.BASE_URL}config.json`, {
    cache: "no-store",
    credentials: "same-origin",
  })
    .then(async (response) => {
      if (!response.ok) {
        return DEFAULT_CONFIG;
      }
      return normalizeConfig((await response.json()) as Partial<AppConfig>);
    })
    .catch(() => DEFAULT_CONFIG);

  return configPromise;
}

let resolvedConfig: AppConfig | null = null;

export function setConfig(config: AppConfig): void {
  resolvedConfig = config;
}

export function getConfig(): AppConfig {
  if (!resolvedConfig) {
    throw new Error("Application config has not been loaded yet.");
  }
  return resolvedConfig;
}

export function routerBasePath(config: AppConfig): string {
  return config.uiBasePath.replace(/\/$/, "") || "/";
}
