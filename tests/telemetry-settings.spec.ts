import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("telemetry can be enabled and disabled with data deletion", async ({ page }) => {
  let consent = "granted";
  const calls: string[] = [];

  await page.route("**/ui/config.json", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    body.telemetry = { enabled: true, mode: "prompt", privacyUrl: "" };
    await route.fulfill({ response, json: body });
  });
  await page.route("**/telemetry/status", async (route) => {
    await route.fulfill({
      json: {
        mode: "prompt",
        environment: "dev",
        consent,
        consentVersion: "2026-11-26-v2",
        currentConsentVersion: "2026-11-26-v2",
        instanceId: "00000000-0000-0000-0000-000000000000",
        registered: true,
        lastSentAt: "2026-11-27T00:00:00Z",
        nextSendAt: "2026-11-28T00:00:00Z",
        queueDepth: 0,
        lastError: null,
        privacyUrl: "",
      },
    });
  });
  await page.route("**/telemetry/consent", async (route) => {
    calls.push(`consent:${route.request().method()}`);
    consent = "denied";
    await route.fulfill({
      json: {
        mode: "prompt",
        consent: "denied",
        consentVersion: "2026-11-26-v2",
        currentConsentVersion: "2026-11-26-v2",
      },
    });
  });
  await page.route("**/telemetry/data", async (route) => {
    calls.push(`data:${route.request().method()}`);
    await route.fulfill({ status: 204 });
  });

  await login(page);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByText("Instance ID")).toBeVisible();
  await page.getByRole("button", { name: "Disable and delete my data" }).click();
  const dialog = page.getByRole("dialog", { name: "Disable telemetry and delete data?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Disable and delete" }).click();
  await expect(dialog).toBeHidden();

  expect(calls).toEqual(["consent:POST", "data:DELETE"]);
  await expect(page.getByRole("button", { name: "Enable telemetry" })).toBeVisible();
  await expect(page.getByText("Instance ID")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send now" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete my data" })).toHaveCount(0);
});
