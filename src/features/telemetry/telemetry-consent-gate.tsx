import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { useTelemetryStatus } from "@/hooks/queries";
import { canManageTelemetry } from "@/lib/telemetry";
import { Megaphone, X } from "lucide-react";
import { lazy, Suspense, useState } from "react";

const TelemetryConsentDialog = lazy(() =>
  import("./telemetry-consent-dialog").then((module) => ({
    default: module.TelemetryConsentDialog,
  })),
);

const DISMISSED_KEY = "tangerine.telemetry.banner-dismissed";

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed(): void {
  try {
    window.sessionStorage.setItem(DISMISSED_KEY, "1");
  } catch {
    // Storage is unavailable; the banner still hides for this render.
  }
}

/**
 * Non-blocking consent banner for administrators. It appears only while the
 * agent is in prompt mode and the installation has not answered yet.
 */
export function TelemetryConsentGate() {
  const { user, session } = useAuth();
  const canManage = canManageTelemetry(user, session);
  const statusQuery = useTelemetryStatus({ enabled: canManage });
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(readDismissed);

  if (!canManage) {
    return null;
  }

  const status = statusQuery.data;
  const needsConsent =
    status?.mode === "prompt" && (status.consent === "unknown" || status.consent === "stale");

  function dismiss() {
    rememberDismissed();
    setDismissed(true);
  }

  return (
    <>
      {needsConsent && !dismissed ? (
        <div className="border-b border-orange-200 bg-orange-50/80 px-4 py-2.5 dark:border-orange-900/60 dark:bg-orange-950/30 sm:px-6">
          <div className="flex items-center gap-3">
            <Megaphone className="size-4 shrink-0 text-orange-700 dark:text-orange-300" />
            <p className="min-w-0 flex-1 text-xs text-orange-900 dark:text-orange-100">
              {status?.consent === "stale"
                ? "The telemetry notice changed. Review it to keep sharing or turn it off."
                : "Help improve Tangerine with an anonymous daily heartbeat. Nothing is sent until you allow it."}
            </p>
            <Button size="sm" onClick={() => setOpen(true)}>
              Review
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-7 shrink-0"
              onClick={dismiss}
              aria-label="Dismiss telemetry notice"
              title="Dismiss"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
      {open ? (
        <Suspense fallback={null}>
          <TelemetryConsentDialog open={open} onClose={() => setOpen(false)} status={status} />
        </Suspense>
      ) : null}
    </>
  );
}
