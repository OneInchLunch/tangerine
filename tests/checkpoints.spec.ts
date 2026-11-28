import { expect, test } from "@playwright/test";
import { csrfToken, login, uniqueName, waitForTask } from "./helpers";

test("on-demand remotes hide checkpoint publication settings", async ({ page }) => {
  await login(page);
  const csrf = await csrfToken(page);
  const remoteName = uniqueName("qa-on-demand-remote");
  const repositoryName = uniqueName("qa-on-demand-repo");
  let remoteHref = "";
  let repositoryHref = "";

  try {
    const remoteResponse = await page.request.post("/pulp/api/v3/remotes/file/file/", {
      headers: { "X-CSRFToken": csrf },
      data: {
        name: remoteName,
        url: "https://fixtures.pulpproject.org/file/PULP_MANIFEST",
        policy: "on_demand",
      },
    });
    expect(remoteResponse.ok()).toBeTruthy();
    const remote = (await remoteResponse.json()) as { pulp_href: string };
    remoteHref = remote.pulp_href;

    const repositoryResponse = await page.request.post("/pulp/api/v3/repositories/file/file/", {
      headers: { "X-CSRFToken": csrf },
      data: { name: repositoryName, remote: remoteHref },
    });
    expect(repositoryResponse.ok()).toBeTruthy();
    const repository = (await repositoryResponse.json()) as { pulp_href: string };
    repositoryHref = repository.pulp_href;

    const syncResponse = await page.request.post(`${repositoryHref}sync/`, {
      headers: { "X-CSRFToken": csrf },
      data: {},
    });
    expect(syncResponse.ok()).toBeTruthy();
    const syncTask = (await syncResponse.json()) as { task: string };
    await waitForTask(page, syncTask.task);

    await page.goto(`/ui/repositories/detail?href=${encodeURIComponent(repositoryHref)}`);
    await expect(page.getByRole("heading", { name: repositoryName })).toBeVisible();
    await page.getByRole("button", { name: "Publish latest version" }).click();

    await expect(page.getByRole("heading", { name: "Publish repository version" })).toBeVisible();
    await expect(page.getByText("Checkpoints are unavailable for this remote")).toBeVisible();
    await expect(page.getByLabel("Checkpoint publication")).toHaveCount(0);

    await page.getByRole("button", { name: "Cancel" }).click();
  } finally {
    if (repositoryHref) {
      const deleted = await page.request.delete(repositoryHref, {
        headers: { "X-CSRFToken": csrf },
      });
      if (deleted.ok()) {
        const body = (await deleted.json().catch(() => ({}))) as { task?: string };
        if (body.task) {
          await waitForTask(page, body.task);
        }
      }
    }
    if (remoteHref) {
      await page.request.delete(remoteHref, { headers: { "X-CSRFToken": csrf } });
    }
  }
});
