import { PrivacyPolicy } from "@/components/privacy-policy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Always-available privacy policy and telemetry transparency section. */
export function PrivacyPanel() {
  return (
    <div id="settings-privacy" className="scroll-mt-24">
      <Card>
        <CardHeader>
          <CardTitle>Privacy</CardTitle>
          <CardDescription>
            The telemetry heartbeat is optional and prompt-only. Nothing is sent until an
            administrator explicitly allows it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <details className="rounded-md border border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/40">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Read the full privacy policy (version 2026-11-26-v2)
            </summary>
            <div className="max-h-[32rem] overflow-auto border-t border-zinc-200 p-3 dark:border-zinc-800">
              <PrivacyPolicy />
            </div>
          </details>
          <p className="text-meta text-zinc-500 dark:text-zinc-400">
            Privacy contact:{" "}
            <a
              href="mailto:privacy@oneinchlunch.com"
              className="font-medium text-orange-700 underline underline-offset-2 hover:text-orange-600 dark:text-orange-300"
            >
              privacy@oneinchlunch.com
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
