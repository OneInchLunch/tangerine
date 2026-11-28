import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DetailRow } from "@/components/ui/detail-row";
import { Modal } from "@/components/ui/modal";
import { TelemetryConsentDialog } from "@/features/telemetry/telemetry-consent-dialog";
import { useDisableAndDeleteTelemetry, useTelemetryStatus } from "@/hooks/queries";
import { formatDateTime } from "@/lib/format";
import { telemetryErrorMessage, type TelemetryConsentValue } from "@/lib/telemetry";
import { toast } from "@/lib/toast-store";
import { useState } from "react";

function consentBadge(consent: TelemetryConsentValue): {
  tone: "success" | "neutral" | "warning";
  label: string;
} {
  switch (consent) {
    case "granted":
      return { tone: "success", label: "Sharing" };
    case "denied":
      return { tone: "neutral", label: "Off" };
    case "stale":
      return { tone: "warning", label: "Review required" };
    default:
      return { tone: "warning", label: "Not decided" };
  }
}

export function TelemetryPanel() {
  const statusQuery = useTelemetryStatus();
  const disableAndDelete = useDisableAndDeleteTelemetry();
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [previewOnly, setPreviewOnly] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (statusQuery.isPending) {
    return (
      <Card id="settings-telemetry" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>Telemetry</CardTitle>
          <CardDescription>Checking the optional heartbeat agent…</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (statusQuery.isError || !statusQuery.data) {
    return (
      <Card id="settings-telemetry" className="scroll-mt-24">
        <CardHeader>
          <CardTitle>Telemetry</CardTitle>
          <CardDescription>The telemetry agent is not reachable right now.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p role="alert" className="text-red-600 dark:text-red-400">
            {telemetryErrorMessage(statusQuery.error)}
          </p>
          <Button variant="outline" onClick={() => void statusQuery.refetch()}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const status = statusQuery.data;
  const badge = consentBadge(status.consent);
  // Only show the instance/heartbeat detail rows while telemetry is actually
  // sharing. When it is denied, undisclosed, or stale, the rows describe an
  // idle agent and add noise to the consent controls.
  const sharing = status.mode !== "disabled" && status.consent === "granted";

  function confirmDisableAndDelete() {
    disableAndDelete.mutate(status.currentConsentVersion, {
      onSuccess: () => {
        toast.success("Telemetry turned off and data deleted");
        setDeleteOpen(false);
      },
      onError: (error) => toast.error(telemetryErrorMessage(error)),
    });
  }

  return (
    <>
      <Card id="settings-telemetry" className="scroll-mt-24">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Telemetry</CardTitle>
              <CardDescription>
                Optional anonymous heartbeat shared with the Tangerine maintainers. It contains no
                names, addresses, object identifiers, or content.
              </CardDescription>
            </div>
            <Badge tone={badge.tone}>{badge.label}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {sharing ? (
            <>
              <DetailRow label="Instance ID" value={status.instanceId} mono />
              <DetailRow label="Environment" value={status.environment} />
              <DetailRow label="Registered" value={status.registered ? "Yes" : "No"} />
              <DetailRow label="Last sent" value={formatDateTime(status.lastSentAt)} />
              <DetailRow label="Next send" value={formatDateTime(status.nextSendAt)} />
              <DetailRow label="Queued heartbeats" value={status.queueDepth} />
              <DetailRow
                label="Consent version"
                value={
                  status.consentVersion === status.currentConsentVersion
                    ? status.consentVersion
                    : `${status.consentVersion} (current: ${status.currentConsentVersion})`
                }
                mono
              />
            </>
          ) : null}
          {status.privacyUrl ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              <a
                href={status.privacyUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-orange-700 underline underline-offset-2 hover:text-orange-600 dark:text-orange-300"
              >
                Privacy policy
              </a>
            </p>
          ) : null}
          {sharing && status.lastError ? (
            <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">
              Last error: {status.lastError}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-2">
            {status.consent === "granted" ? (
              <Button
                variant="danger"
                onClick={() => setDeleteOpen(true)}
                disabled={disableAndDelete.isPending}
              >
                Disable and delete my data
              </Button>
            ) : (
              <Button
                onClick={() => {
                  setPreviewOnly(false);
                  setDecisionOpen(true);
                }}
              >
                Enable telemetry
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => {
                setPreviewOnly(true);
                setDecisionOpen(true);
              }}
            >
              Preview payload
            </Button>
          </div>
        </CardContent>
      </Card>

      <TelemetryConsentDialog
        open={decisionOpen}
        onClose={() => setDecisionOpen(false)}
        status={status}
        previewOnly={previewOnly}
      />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Disable telemetry and delete data?"
        description="This turns telemetry off and erases the heartbeats already sent."
        busy={disableAndDelete.isPending}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={disableAndDelete.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={confirmDisableAndDelete}
              disabled={disableAndDelete.isPending}
            >
              {disableAndDelete.isPending ? "Disabling…" : "Disable and delete"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          Tangerine will stop sending heartbeats, remove the stored heartbeats for this
          installation, and reset the telemetry identity. The next administrator sign-in will ask
          for consent again.
        </p>
        {disableAndDelete.error ? (
          <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
            {telemetryErrorMessage(disableAndDelete.error)}
          </p>
        ) : null}
      </Modal>
    </>
  );
}
