import type { GatewaySession } from "@/api/gateway";
import type { User } from "@/api/types";
import { getConfig } from "@/lib/config";

export type TelemetryMode = "prompt" | "disabled";
export type TelemetryConsentValue = "unknown" | "granted" | "denied" | "stale";

export interface TelemetryStatus {
  mode: TelemetryMode;
  environment: "dev" | "prod";
  consent: TelemetryConsentValue;
  consentVersion: string;
  currentConsentVersion: string;
  instanceId: string;
  registered: boolean;
  lastSentAt: string | null;
  nextSendAt: string | null;
  queueDepth: number;
  lastError: string | null;
  privacyUrl: string;
}

export interface TelemetryConsentNotice {
  version: string;
  title: string;
  paragraphs: string[];
  privacyUrl: string;
  payload: Record<string, unknown>;
}

export interface PulpPodContainer {
  name: string;
  image: string;
  ready: boolean;
  restarts: number;
  state: string;
}

export interface PulpPodCondition {
  type: string;
  status: string;
  reason: string;
  message: string;
  lastTransitionTime?: string | null;
}

export interface PulpPodEvent {
  type: string;
  reason: string;
  message: string;
  count: number;
  lastTimestamp?: string | null;
}

export interface PulpPod {
  name: string;
  namespace: string;
  component: string;
  phase: string;
  ready: string;
  restarts: number;
  node: string;
  podIP: string;
  startTime?: string | null;
  containers: PulpPodContainer[];
  conditions: PulpPodCondition[];
  events: PulpPodEvent[];
}

export interface PulpServiceStatus {
  namespace: string;
  generatedAt: string;
  pods: PulpPod[];
}

export class TelemetryError extends Error {
  status: number;
  detail: string;

  constructor(message: string, status: number, detail: string) {
    super(message);
    this.name = "TelemetryError";
    this.status = status;
    this.detail = detail;
  }
}

export function telemetryEnabled(): boolean {
  return getConfig().telemetry.enabled;
}

/** Staff administrators (session mode) or gateway maintainers can change instance telemetry. */
export function canManageTelemetry(user: User | null, session: GatewaySession | null): boolean {
  if (session?.capabilities) {
    return Boolean(session.capabilities.isSuperuser || session.capabilities.manageSso);
  }
  return Boolean(user?.is_staff);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    headers.set("Content-Type", "application/json");
    // A custom header makes cross-origin form posts impossible without a
    // preflight, and this endpoint never answers CORS preflights.
    headers.set("X-Tangerine-Telemetry", "1");
  }

  const response = await fetch(`/telemetry${path}`, {
    ...init,
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? ((await response.json()) as { detail?: string })
    : null;

  if (!response.ok) {
    const detail =
      typeof body?.detail === "string" ? body.detail : `Request failed with ${response.status}`;
    throw new TelemetryError(detail, response.status, detail);
  }

  return body as T;
}

export function fetchTelemetryStatus(signal?: AbortSignal): Promise<TelemetryStatus> {
  return request<TelemetryStatus>("/status", { signal });
}

export function fetchTelemetryConsent(signal?: AbortSignal): Promise<TelemetryConsentNotice> {
  return request<TelemetryConsentNotice>("/consent", { signal });
}

export function setTelemetryConsent(granted: boolean, version: string): Promise<TelemetryStatus> {
  return request<TelemetryStatus>("/consent", {
    method: "POST",
    body: JSON.stringify({ granted, version }),
  });
}

export function deleteTelemetryData(): Promise<void> {
  return request("/data", { method: "DELETE" });
}

export function fetchPulpServices(signal?: AbortSignal): Promise<PulpServiceStatus> {
  return request<PulpServiceStatus>("/pulp/services", { signal });
}

export function telemetryErrorMessage(error: unknown): string {
  if (error instanceof TelemetryError) {
    return error.detail;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Telemetry is unavailable.";
}
