import { InlineAlert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";

/** Show the slow-load notice once the inventory has waited this long. */
export const SLOW_CONTENT_LOAD_MS = 7_000;

const DISMISSED_KEY = "tangerine.content.slow-load-dismissed";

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
    // Storage is unavailable; the notice still hides for this render.
  }
}

export interface SlowContentNoticeState {
  elapsedMs: number;
  settled: boolean;
}

/**
 * Times the page's initial inventory requests and returns a notice once they
 * pass the threshold. Only the initial load is measured; cached data renders
 * immediately and never warns.
 */
export function useSlowContentNotice(isLoading: boolean) {
  const startedAt = useRef(performance.now());
  const finished = useRef(false);
  const [dismissed, setDismissed] = useState(readDismissed);
  const [notice, setNotice] = useState<SlowContentNoticeState | null>(null);

  useEffect(() => {
    if (dismissed || finished.current) {
      return;
    }
    if (!isLoading) {
      finished.current = true;
      const elapsedMs = performance.now() - startedAt.current;
      if (elapsedMs >= SLOW_CONTENT_LOAD_MS) {
        setNotice({ elapsedMs, settled: true });
      }
      return;
    }
    // Show the notice while the page is still waiting, then replace the copy
    // with the final duration when the queries settle.
    const tick = () => {
      const elapsedMs = performance.now() - startedAt.current;
      if (elapsedMs >= SLOW_CONTENT_LOAD_MS) {
        // Keep the live copy without re-rendering on every tick.
        setNotice((previous) => previous ?? { elapsedMs, settled: false });
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [dismissed, isLoading]);

  function dismiss() {
    setDismissed(true);
    setNotice(null);
    rememberDismissed();
  }

  return { notice, dismiss };
}

export function SlowContentNotice({
  notice,
  onDismiss,
}: {
  notice: SlowContentNoticeState;
  onDismiss: () => void;
}) {
  const seconds = (notice.elapsedMs / 1000).toFixed(1);
  return (
    <div role="status">
      <InlineAlert
        tone="warning"
        title={notice.settled ? `Content took ${seconds}s to load` : "Content is loading slowly"}
      >
        <p>
          {notice.settled
            ? `Tangerine waited ${seconds} seconds for Pulp to answer the plugin and content inventory for this page.`
            : "Tangerine has been waiting more than seven seconds for Pulp to answer the plugin and content inventory for this page."}{" "}
          A common cause is Pulp opening a new PostgreSQL connection for every API request: the Pulp
          Operator leaves <code>CONN_MAX_AGE</code> at <code>0</code>, which is very slow when the
          database is remote. This page issues many small requests, so the cost multiplies.
        </p>
        <p className="mt-2">
          Set a longer connection lifetime on the Pulp CR, then let the operator roll the pods:
        </p>
        <pre className="mt-2 overflow-x-auto rounded-md bg-amber-950/5 p-2 font-mono text-micro dark:bg-amber-950/30">
          {`spec:
  api:
    gunicorn_workers: 4          # optional: more concurrency
    env_vars:
      - name: PULP_DATABASES__default__CONN_MAX_AGE
        value: "300"
      - name: PULP_DATABASES__default__CONN_HEALTH_CHECKS
        value: "true"`}
        </pre>
        <p className="mt-2">
          Add the same <code>env_vars</code> entries under <code>spec.content</code> and{" "}
          <code>spec.worker</code>.
        </p>
        <Button variant="ghost" size="sm" className="mt-2" onClick={onDismiss}>
          Dismiss for this session
        </Button>
      </InlineAlert>
    </div>
  );
}
