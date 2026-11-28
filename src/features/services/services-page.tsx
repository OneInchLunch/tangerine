import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorPanel } from "@/components/ui/error-panel";
import { InlineAlert } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { RefreshButton } from "@/components/ui/refresh-button";
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePulpServices, useWorkers } from "@/hooks/queries";
import { getConfig } from "@/lib/config";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatRelative } from "@/lib/format";
import { telemetryErrorMessage, type PulpPod } from "@/lib/telemetry";
import { Server } from "lucide-react";
import { useState } from "react";

function phaseTone(phase: string): "success" | "warning" | "danger" | "neutral" {
  switch (phase) {
    case "Running":
    case "Succeeded":
      return "success";
    case "Pending":
      return "warning";
    case "Failed":
      return "danger";
    default:
      return "neutral";
  }
}

function PodDetails({ pod }: { pod: PulpPod }) {
  return (
    <div className="space-y-5 text-sm">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        <div>
          <dt className="text-meta text-zinc-500 dark:text-zinc-400">Component</dt>
          <dd className="font-medium text-zinc-800 dark:text-zinc-200">{pod.component || "—"}</dd>
        </div>
        <div>
          <dt className="text-meta text-zinc-500 dark:text-zinc-400">Phase</dt>
          <dd className="font-medium text-zinc-800 dark:text-zinc-200">{pod.phase}</dd>
        </div>
        <div>
          <dt className="text-meta text-zinc-500 dark:text-zinc-400">Ready</dt>
          <dd className="font-medium text-zinc-800 dark:text-zinc-200">{pod.ready}</dd>
        </div>
        <div>
          <dt className="text-meta text-zinc-500 dark:text-zinc-400">Restarts</dt>
          <dd className="font-medium text-zinc-800 dark:text-zinc-200">{pod.restarts}</dd>
        </div>
        <div>
          <dt className="text-meta text-zinc-500 dark:text-zinc-400">Node</dt>
          <dd className="truncate font-mono text-xs text-zinc-700 dark:text-zinc-300">
            {pod.node || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-meta text-zinc-500 dark:text-zinc-400">Pod IP</dt>
          <dd className="font-mono text-xs text-zinc-700 dark:text-zinc-300">{pod.podIP || "—"}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-meta text-zinc-500 dark:text-zinc-400">Started</dt>
          <dd className="text-zinc-700 dark:text-zinc-300">
            {formatDateTime(pod.startTime ?? null)}
          </dd>
        </div>
      </dl>

      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Containers
        </h3>
        <div className="mt-2 overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Container</TableHead>
                <TableHead>Ready</TableHead>
                <TableHead>Restarts</TableHead>
                <TableHead>State</TableHead>
                <TableHead>Image</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pod.containers.map((container) => (
                <TableRow key={container.name}>
                  <TableCell className="font-medium">{container.name}</TableCell>
                  <TableCell>{container.ready ? "Yes" : "No"}</TableCell>
                  <TableCell>{container.restarts}</TableCell>
                  <TableCell>{container.state}</TableCell>
                  <TableCell className="max-w-xs truncate font-mono text-micro">
                    {container.image}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      {pod.conditions.length ? (
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Conditions
          </h3>
          <ul className="mt-2 space-y-1.5">
            {pod.conditions.map((condition) => (
              <li
                key={condition.type}
                className="rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    {condition.type}
                  </span>
                  <Badge tone={condition.status === "True" ? "success" : "neutral"}>
                    {condition.status}
                  </Badge>
                </div>
                {condition.reason || condition.message ? (
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {[condition.reason, condition.message].filter(Boolean).join(": ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {pod.events.length ? (
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Recent events
          </h3>
          <ul className="mt-2 space-y-1.5">
            {pod.events.map((event, index) => (
              <li
                key={`${event.reason}-${index}`}
                className="rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    {event.reason}
                  </span>
                  <span className="text-meta text-zinc-400">
                    {event.lastTimestamp ? formatRelative(event.lastTimestamp) : "—"}
                    {event.count > 1 ? ` · ${event.count}x` : ""}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{event.message}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function PulpServicesPage() {
  const config = getConfig();
  const telemetryEnabled = config.telemetry.enabled;
  const services = usePulpServices({ enabled: telemetryEnabled });
  const workers = useWorkers();
  const [selectedPod, setSelectedPod] = useState<PulpPod | null>(null);

  const isRefreshing = services.isFetching || workers.isFetching;

  function refresh() {
    void services.refetch();
    void workers.refetch();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pulp Services"
        description="Pulp pods and the application workers that execute tasks."
        actions={<RefreshButton isFetching={isRefreshing} onClick={refresh} />}
      />

      {!telemetryEnabled ? (
        <InlineAlert tone="info" title="Pod status needs the telemetry agent">
          The telemetry agent supplies read-only Kubernetes pod status. It is disabled in this
          deployment, so only the application worker inventory is available.
        </InlineAlert>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Pulp pods</CardTitle>
              <CardDescription>
                Pods reported by the Kubernetes API
                {services.data?.namespace ? ` in ${services.data.namespace}` : ""}.
              </CardDescription>
            </div>
            <Server className="size-4 text-zinc-400" />
          </CardHeader>
          <CardContent className="p-0">
            {services.isError ? (
              <div className="p-4">
                <InlineAlert tone="warning" title="Pod status is unavailable">
                  {telemetryErrorMessage(services.error)}
                </InlineAlert>
              </div>
            ) : services.isLoading ? (
              <TableSkeleton rows={5} rowClassName="h-12" />
            ) : services.data?.pods.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Component</TableHead>
                    <TableHead>Pod</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Ready</TableHead>
                    <TableHead className="hidden sm:table-cell">Restarts</TableHead>
                    <TableHead className="hidden lg:table-cell">Node</TableHead>
                    <TableHead className="hidden md:table-cell">Started</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.data.pods.map((pod) => (
                    <TableRow key={pod.name}>
                      <TableCell className="font-medium text-zinc-800 dark:text-zinc-200">
                        {pod.component || "—"}
                      </TableCell>
                      <TableCell className="max-w-xs truncate font-mono text-xs">
                        {pod.name}
                      </TableCell>
                      <TableCell>
                        <Badge tone={phaseTone(pod.phase)}>{pod.phase}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{pod.ready}</TableCell>
                      <TableCell className="hidden text-xs sm:table-cell">{pod.restarts}</TableCell>
                      <TableCell className="hidden max-w-[12rem] truncate font-mono text-micro lg:table-cell">
                        {pod.node || "—"}
                      </TableCell>
                      <TableCell className="hidden text-xs text-zinc-500 dark:text-zinc-400 md:table-cell">
                        {formatRelative(pod.startTime ?? null)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedPod(pod)}
                          aria-label={`View details for ${pod.name}`}
                        >
                          Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState
                icon={Server}
                title="No Pulp pods found"
                description="The agent could not find pods matching the configured Pulp selectors."
              />
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Application workers</CardTitle>
          <CardDescription>
            Workers that heartbeat with Pulp and execute tasks. Current-task details live here.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {workers.isError ? (
            <div className="p-4">
              <ErrorPanel
                title="Could not load workers"
                message={errorMessage(workers.error)}
                onRetry={() => void workers.refetch()}
              />
            </div>
          ) : workers.isLoading ? (
            <TableSkeleton rows={3} rowClassName="h-12" />
          ) : workers.data?.results.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Worker</TableHead>
                  <TableHead>Last heartbeat</TableHead>
                  <TableHead className="hidden lg:table-cell">Current task</TableHead>
                  <TableHead className="hidden md:table-cell">Versions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workers.data.results.map((worker) => (
                  <TableRow key={worker.pulp_href ?? worker.name}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                          <Server className="size-4" />
                        </span>
                        <div>
                          <p className="font-medium text-zinc-900 dark:text-zinc-100">
                            {worker.name ?? "Unnamed worker"}
                          </p>
                          <p className="font-mono text-micro text-zinc-400 dark:text-zinc-500">
                            {worker.pulp_href}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatRelative(worker.last_heartbeat)}
                    </TableCell>
                    <TableCell className="hidden max-w-xs truncate font-mono text-meta text-zinc-500 dark:text-zinc-400 lg:table-cell">
                      {worker.current_task || "Idle"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {worker.versions
                          ? Object.entries(worker.versions)
                              .filter(([, version]) => version)
                              .slice(0, 3)
                              .map(([component, version]) => (
                                <Badge key={component} tone="neutral" className="font-mono">
                                  {component} {version}
                                </Badge>
                              ))
                          : "—"}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={Server}
              title="No workers online"
              description="Start a Pulp worker service to process tasks."
            />
          )}
        </CardContent>
      </Card>

      {selectedPod ? (
        <Modal
          open
          onClose={() => setSelectedPod(null)}
          title={selectedPod.name}
          description={`${selectedPod.namespace} · ${selectedPod.phase}`}
          className="max-w-4xl"
        >
          <PodDetails pod={selectedPod} />
        </Modal>
      ) : null}
    </div>
  );
}
