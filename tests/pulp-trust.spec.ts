import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const configuredTrust = {
  known: true,
  applicable: true,
  required: true,
  mountTrustedCa: true,
  configMapKey: "pulp-trusted-ca:ca.crt",
  bundlePresent: true,
  bundleBytes: 4096,
};

const missingTrust = {
  known: true,
  applicable: true,
  required: true,
  mountTrustedCa: false,
  configMapKey: null,
  bundlePresent: false,
  bundleBytes: null,
};

async function mockConfig(page: import("@playwright/test").Page, pulpTrust: object) {
  const response = await page.request.get("/ui/config.json");
  expect(response.ok()).toBeTruthy();
  const config = (await response.json()) as Record<string, unknown>;
  config.pulpTrust = pulpTrust;
  await page.route("**/config.json", (route) => route.fulfill({ json: config }));
}

test("dashboard reports a configured Pulp CA bundle", async ({ page }) => {
  await mockConfig(page, configuredTrust);
  await login(page);

  await expect(page.getByRole("heading", { name: "Transport security" })).toBeVisible();
  await expect(page.getByText("Trusted CA bundle is configured")).toBeVisible();
  await expect(page.getByText(/pulp-trusted-ca:ca\.crt/)).toBeVisible();
  await expect(page.getByRole("img", { name: "TLS trust configured" }).first()).toBeVisible();
});

test("dashboard explains a missing Pulp CA bundle", async ({ page }) => {
  await mockConfig(page, missingTrust);
  await login(page);

  await expect(page.getByText("Pulp is missing a trusted CA bundle")).toBeVisible();
  await expect(page.getByText(/mount_trusted_ca: true/).first()).toBeVisible();
  await expect(page.getByText(/mount_trusted_ca_configmap_key/).first()).toBeVisible();
});

test("dashboard keeps the CA check neutral without a Pulp CR", async ({ page }) => {
  await mockConfig(page, {
    known: true,
    applicable: false,
    required: true,
    mountTrustedCa: false,
    configMapKey: null,
    bundlePresent: false,
    bundleBytes: null,
  });
  await login(page);

  await expect(page.getByText("No Pulp CR")).toBeVisible();
  await expect(page.getByRole("img", { name: "TLS trust not reported" }).first()).toBeVisible();
});
