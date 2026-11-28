import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const SLOW_TITLE = "Content is loading slowly";

test("warns when the content inventory takes more than seven seconds", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);

  // Keep the plugin availability queries pending so the page never settles.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/pulp\/api\/v3\/(repositories|content)\//, async (route) => {
    await gate;
    await route.fulfill({ status: 503, body: '{"detail":"held by test"}' }).catch(() => undefined);
  });

  await page.getByRole("link", { name: "Plugins & Content", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Plugins & Content", exact: true })).toBeVisible();
  await expect(page.getByText("Your content is loading…")).toBeVisible();

  const notice = page.getByRole("status").filter({ hasText: SLOW_TITLE });
  await expect(notice).toBeVisible({ timeout: 12_000 });
  await expect(notice).toContainText("PULP_DATABASES__default__CONN_MAX_AGE");
  await expect(notice).toContainText("CONN_HEALTH_CHECKS");

  await notice.getByRole("button", { name: "Dismiss for this session" }).click();
  await expect(notice).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem("tangerine.content.slow-load-dismissed")),
    )
    .toBe("1");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Plugins & Content", exact: true })).toBeVisible();
  await page.waitForTimeout(8_000);
  await expect(page.getByRole("status").filter({ hasText: SLOW_TITLE })).toHaveCount(0);

  release();
});

test("does not warn when the content inventory is fast", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Plugins & Content", exact: true }).click();

  // The stat card switches from "—" to a number once the inventory settles.
  const inUse = page.getByRole("button", { name: "Show plugins in use in the content list" });
  await expect(inUse).toContainText(/\d/);
  await expect(page.getByRole("status").filter({ hasText: SLOW_TITLE })).toHaveCount(0);
});
