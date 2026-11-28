import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const artifact = {
  pulp_href: "/pulp/api/v3/artifacts/01a20dae-b472-748d-bba2-510e191c1c26/",
  file: "artifact/e3/file",
  size: 12,
  sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  pulp_created: "2026-11-27T00:00:00Z",
};

test("artifact paths link through the core artifact distribution", async ({ page }) => {
  await page.route("**/pulp/api/v3/artifacts/**", (route) =>
    route.fulfill({ json: { count: 1, next: null, previous: null, results: [artifact] } }),
  );
  await page.route("**/pulp/api/v3/distributions/core/artifacts/**", (route) =>
    route.fulfill({
      json: {
        count: 1,
        next: null,
        previous: null,
        results: [
          {
            pulp_href:
              "/pulp/api/v3/distributions/core/artifacts/00000000-0000-0000-0000-000000000001/",
            base_url: "https://pulp.example.test/pulp/content/",
          },
        ],
      },
    }),
  );

  await login(page);
  await page.goto("/ui/artifacts");
  const link = page.getByRole("link", { name: artifact.file });
  await expect(link).toHaveAttribute(
    "href",
    "https://pulp.example.test/pulp/content/01a20dae-b472-748d-bba2-510e191c1c26/",
  );
});

test("artifact paths are not links without a core artifact distribution", async ({ page }) => {
  await page.route("**/pulp/api/v3/artifacts/**", (route) =>
    route.fulfill({ json: { count: 1, next: null, previous: null, results: [artifact] } }),
  );
  await page.route("**/pulp/api/v3/distributions/core/artifacts/**", (route) =>
    route.fulfill({ json: { count: 0, next: null, previous: null, results: [] } }),
  );

  await login(page);
  await page.goto("/ui/artifacts");
  await expect(page.getByText(artifact.file)).toBeVisible();
  await expect(page.getByRole("link", { name: artifact.file })).toHaveCount(0);
  await expect(page.getByText("Artifacts are served from external storage")).toBeVisible();
});
