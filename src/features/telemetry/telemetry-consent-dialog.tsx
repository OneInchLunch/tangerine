import { PrivacyPolicy } from "@/components/privacy-policy";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useSetTelemetryConsent, useTelemetryConsentNotice } from "@/hooks/queries";
import { telemetryErrorMessage, type TelemetryStatus } from "@/lib/telemetry";
import { useId, useState } from "react";

interface TelemetryConsentDialogProps {
  open: boolean;
  onClose: () => void;
  status?: TelemetryStatus;
  previewOnly?: boolean;
  onDone?: () => void;
}

export function TelemetryConsentDialog({
  open,
  onClose,
  status,
  previewOnly = false,
  onDone,
}: TelemetryConsentDialogProps) {
  const notice = useTelemetryConsentNotice(open);
  const consent = useSetTelemetryConsent();
  const [error, setError] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const authorityId = useId();

  const version = notice.data?.version ?? status?.currentConsentVersion ?? "";
  const privacyUrl = notice.data?.privacyUrl || status?.privacyUrl || "";

  function decide(granted: boolean) {
    if (granted && !authorized) {
      setError("Confirm that you are authorised to consent for this installation.");
      return;
    }
    if (!version) {
      setError("Telemetry is unavailable.");
      return;
    }
    setError(null);
    consent.mutate(
      { granted, version },
      {
        onSuccess: () => {
          onDone?.();
          onClose();
        },
        onError: (failure) => setError(telemetryErrorMessage(failure)),
      },
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={notice.data?.title ?? "Telemetry"}
      description="Review exactly what Tangerine would send."
      busy={consent.isPending}
      footer={
        previewOnly ? (
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => decide(false)} disabled={consent.isPending}>
              No thanks
            </Button>
            <Button
              onClick={() => decide(true)}
              disabled={consent.isPending || !version || !authorized}
            >
              {consent.isPending
                ? "Saving…"
                : status?.consent === "granted"
                  ? "Keep sharing"
                  : "Allow anonymous usage"}
            </Button>
          </>
        )
      }
    >
      {notice.isPending ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading the current notice…</p>
      ) : null}
      {notice.isError ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {telemetryErrorMessage(notice.error)}
        </p>
      ) : null}
      {notice.data ? (
        <div className="space-y-4 text-sm text-zinc-600 dark:text-zinc-300">
          {notice.data.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <details className="rounded-md border border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/40">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Read the full privacy policy (version {version || "current"})
            </summary>
            <div className="max-h-64 overflow-auto border-t border-zinc-200 p-3 dark:border-zinc-800">
              <PrivacyPolicy />
            </div>
          </details>
          {privacyUrl ? (
            <a
              href={privacyUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-sm font-medium text-orange-700 underline underline-offset-2 hover:text-orange-600 dark:text-orange-300"
            >
              Open the hosted privacy policy
            </a>
          ) : null}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Exact payload preview
            </p>
            <pre className="mt-2 max-h-64 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 text-micro font-mono text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
              {JSON.stringify(notice.data.payload, null, 2)}
            </pre>
          </div>
          {!previewOnly ? (
            <label
              htmlFor={authorityId}
              className="flex items-start gap-3 rounded-md border border-zinc-200 bg-zinc-50/60 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/40"
            >
              <input
                id={authorityId}
                type="checkbox"
                checked={authorized}
                onChange={(event) => setAuthorized(event.target.checked)}
                className="mt-0.5 size-4 accent-orange-600"
              />
              <span>
                I confirm that I am authorised to consent to telemetry on behalf of this
                installation.
              </span>
            </label>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
