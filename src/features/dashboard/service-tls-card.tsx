import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineAlert } from "@/components/ui/alert";
import { useStatus } from "@/hooks/queries";
import { getConfig } from "@/lib/config";
import { httpsTlsState, summarizePulpTrust, trustTlsState, type TlsState } from "@/lib/pulp-trust";
import { cn } from "@/lib/utils";
import { Activity, ShieldCheck, ShieldQuestion, ShieldX } from "lucide-react";
import type { ReactNode } from "react";

function TlsIcon({ state }: { state: TlsState }) {
  const Icon = state === "ok" ? ShieldCheck : state === "missing" ? ShieldX : ShieldQuestion;
  const label =
    state === "ok"
      ? "TLS trust configured"
      : state === "missing"
        ? "TLS trust missing"
        : "TLS trust not reported";
  return (
    <span title={label} className="inline-flex">
      <Icon
        role="img"
        aria-label={label}
        className={cn(
          "size-4",
          state === "ok"
            ? "text-emerald-600 dark:text-emerald-400"
            : state === "missing"
              ? "text-red-600 dark:text-red-400"
              : "text-zinc-400 dark:text-zinc-500",
        )}
      />
    </span>
  );
}

function HealthBadge({
  ok,
  loading,
  label,
}: {
  ok: boolean | null;
  loading: boolean;
  label: string;
}) {
  if (loading) {
    return (
      <Badge tone="neutral" className="gap-1">
        <Activity className="size-2.5 animate-pulse" />
        Checking
      </Badge>
    );
  }
  if (ok === null) {
    return <Badge tone="neutral">{label}</Badge>;
  }
  return <Badge tone={ok ? "success" : "danger"}>{label}</Badge>;
}

function TlsRow({
  label,
  detail,
  health,
  healthLabel,
  loading = false,
  tls,
}: {
  label: string;
  detail: string;
  health: boolean | null;
  healthLabel: string;
  loading?: boolean;
  tls: TlsState;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</p>
        <p className="truncate text-meta text-zinc-400 dark:text-zinc-500" title={detail}>
          {detail}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <HealthBadge ok={health} loading={loading} label={healthLabel} />
        <TlsIcon state={tls} />
      </div>
    </div>
  );
}

function TrustNotice({ children }: { children: ReactNode }) {
  return <div className="text-xs leading-relaxed">{children}</div>;
}

/**
 * Per-service TLS summary. Pulp's status API exposes connectivity and the
 * content origin but no TLS state for PostgreSQL, Redis, or S3, so the internal
 * rows reflect the Pulp CR's trusted CA bundle instead.
 */
export function ServiceTlsCard() {
  const status = useStatus();
  const config = getConfig();
  const trust = summarizePulpTrust(config.pulpTrust);
  const internalTls = trustTlsState(trust);
  const apiTls = httpsTlsState(window.location.origin);
  const contentOrigin = status.data?.content_settings?.content_origin ?? null;
  const contentTls = httpsTlsState(contentOrigin);
  const databaseConnected = status.data?.database_connection.connected ?? null;
  const redisConnected = status.data?.redis_connection?.connected ?? null;
  const workers = status.data?.online_workers?.length ?? null;
  const contentApps = status.data?.online_content_apps?.length ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Transport security</CardTitle>
        <CardDescription>
          TLS trust for the Pulp services this deployment can observe.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {trust.status === "missing" ? (
          <InlineAlert tone="danger" title="Pulp is missing a trusted CA bundle">
            <TrustNotice>
              <p>{trust.detail}</p>
              <p className="mt-2">
                Set these fields on the Pulp CR so every Pulp pod trusts the internal CAs used by
                PostgreSQL, Redis, and object storage:
              </p>
              <pre className="mt-2 overflow-x-auto rounded-md bg-red-950/5 p-2 font-mono text-micro dark:bg-red-950/30">
                {`spec:\n  mount_trusted_ca: true\n  mount_trusted_ca_configmap_key: "pulp-trusted-ca:ca.crt"`}
              </pre>
              <p className="mt-2">
                The ConfigMap must exist in the Pulp namespace and contain a non-empty CA bundle
                under the named key.
              </p>
            </TrustNotice>
          </InlineAlert>
        ) : trust.status === "ok" ? (
          <InlineAlert tone="success" title="Trusted CA bundle is configured">
            <TrustNotice>
              <p>{trust.detail}</p>
            </TrustNotice>
          </InlineAlert>
        ) : (
          <InlineAlert tone="info" title={trust.label}>
            <TrustNotice>
              <p>{trust.detail}</p>
              {trust.status === "not-applicable" ? (
                <p className="mt-1">
                  Tangerine checks the Pulp Operator CR. This deployment may use the all-in-one Pulp
                  image or the system trust store.
                </p>
              ) : null}
            </TrustNotice>
          </InlineAlert>
        )}

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          <TlsRow
            label="REST API"
            detail={window.location.origin}
            health={status.isSuccess ? true : status.isError ? false : null}
            healthLabel={
              status.isSuccess ? "Reachable" : status.isError ? "Unavailable" : "Unknown"
            }
            loading={status.isLoading}
            tls={apiTls}
          />
          <TlsRow
            label="Content app"
            detail={contentOrigin ?? "Content origin not reported"}
            health={contentApps === null ? null : contentApps > 0}
            healthLabel={contentApps === null ? "Unknown" : `${contentApps} online`}
            loading={status.isLoading}
            tls={contentTls}
          />
          <TlsRow
            label="Database"
            detail="PostgreSQL connection reported by Pulp"
            health={databaseConnected}
            healthLabel={
              databaseConnected === null
                ? "Unknown"
                : databaseConnected
                  ? "Connected"
                  : "Disconnected"
            }
            loading={status.isLoading}
            tls={internalTls}
          />
          <TlsRow
            label="Redis"
            detail="Cache connection reported by Pulp"
            health={redisConnected}
            healthLabel={
              redisConnected === null
                ? "Not configured"
                : redisConnected
                  ? "Connected"
                  : "Disconnected"
            }
            loading={status.isLoading}
            tls={internalTls}
          />
          <TlsRow
            label="Workers"
            detail="Task workers heartbeating to Pulp"
            health={workers === null ? null : workers > 0}
            healthLabel={workers === null ? "Unknown" : `${workers} online`}
            loading={status.isLoading}
            tls={internalTls}
          />
          <TlsRow
            label="Object storage"
            detail="Pulp does not report S3 connectivity"
            health={null}
            healthLabel="Not reported"
            tls={internalTls}
          />
        </div>

        <p className="text-meta text-zinc-400 dark:text-zinc-500">
          Pulp&apos;s status API reports connectivity and the content origin, but not TLS state for
          PostgreSQL, Redis, or S3. Those rows reflect the Pulp CR trusted CA bundle. The API and
          content app rows use the browser-visible URL scheme.
        </p>
      </CardContent>
    </Card>
  );
}
