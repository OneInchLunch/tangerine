import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("Pulp Services shows pod status and a details popup", async ({ page }) => {
  await page.route("**/ui/config.json", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    body.telemetry = { enabled: true, mode: "prompt", privacyUrl: "" };
    await route.fulfill({ response, json: body });
  });
  await page.route("**/telemetry/pulp/services", (route) =>
    route.fulfill({
      json: {
        namespace: "pulp",
        generatedAt: "2026-11-27T00:00:00Z",
        pods: [
          {
            name: "pulp-api-abc",
            namespace: "pulp",
            component: "api",
            phase: "Running",
            ready: "1/1",
            restarts: 0,
            node: "worker-1",
            podIP: "192.0.2.10",
            startTime: "2026-11-26T00:00:00Z",
            containers: [
              {
                name: "api",
                image: "pulp:3.123.0",
                ready: true,
                restarts: 0,
                state: "Running",
              },
            ],
            conditions: [
              {
                type: "Ready",
                status: "True",
                reason: "",
                message: "",
                lastTransitionTime: "2026-11-26T00:00:00Z",
              },
            ],
            events: [
              {
                type: "Normal",
                reason: "Started",
                message: "Started container api",
                count: 1,
                lastTimestamp: "2026-11-26T00:00:00Z",
              },
            ],
          },
        ],
      },
    }),
  );

  await login(page);
  await page.getByRole("link", { name: "Pulp Services", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pulp Services", exact: true })).toBeVisible();
  await expect(page.getByText("pulp-api-abc")).toBeVisible();
  await expect(page.getByText("Application workers")).toBeVisible();

  await page.getByRole("button", { name: "View details for pulp-api-abc" }).click();
  const dialog = page.getByRole("dialog", { name: "pulp-api-abc" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("worker-1")).toBeVisible();
  await expect(dialog.getByText("Started container api")).toBeVisible();
});
