import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const emptyPage = { count: 0, next: null, previous: null, results: [] };

test("empty plugins stay hidden unless they have a repository or a search match", async ({
  page,
}) => {
  await page.route("**/pulp/api/v3/content/file/files/**", (route) =>
    route.fulfill({ json: emptyPage }),
  );
  await page.route("**/pulp/api/v3/content/rpm/**", (route) => route.fulfill({ json: emptyPage }));
  await page.route("**/pulp/api/v3/repositories/**", (route) => {
    const url = route.request().url();
    if (url.includes("pulp_type__in=file.file")) {
      return route.fulfill({ json: emptyPage });
    }
    if (url.includes("pulp_type__in=rpm.rpm")) {
      return route.fulfill({
        json: { ...emptyPage, count: 1 },
      });
    }
    return route.continue();
  });

  await login(page);
  await page.getByRole("link", { name: "Plugins & Content", exact: true }).click();

  // RPM has a repository but no content, so it stays available.
  await expect(page.getByRole("button", { name: /^RPM\b/ })).toBeVisible();
  // File has neither content nor a repository, so it is hidden.
  await expect(page.getByRole("button", { name: /^File\b/ })).toHaveCount(0);

  // A search still reaches the hidden plugin so it can be opened for upload.
  await page.getByLabel("Filter content types").fill("file");
  const filePlugin = page.getByRole("button", { name: /^File\b/ });
  await expect(filePlugin).toBeVisible();
  await page.getByRole("button", { name: /^Files/ }).click();
  await expect(page.getByRole("dialog", { name: "File Files content" })).toBeVisible();

  await page.getByRole("button", { name: "Close content pane" }).click();
  await page.getByLabel("Filter content types").fill("");
  await expect(page.getByRole("button", { name: /^File\b/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^RPM\b/ })).toBeVisible();
});
