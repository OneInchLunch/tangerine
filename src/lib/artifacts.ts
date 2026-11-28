import { resourceIdFromHref } from "@/api/resources";

/**
 * Resolve an artifact download URL. Pulp stores artifacts by a relative key and
 * only serves them through the singleton `core.artifacts` distribution, by
 * artifact UUID. Object-storage deployments have no such distribution, so the
 * key is not directly downloadable from Pulp.
 */
export function artifactDownloadUrl(
  file: string | null | undefined,
  artifactHref: string | null | undefined,
  distributionBaseUrl: string | null | undefined,
): string | null {
  if (!file) {
    return null;
  }
  if (/^https?:\/\//i.test(file)) {
    return file;
  }
  if (!artifactHref || !distributionBaseUrl) {
    return null;
  }
  const id = resourceIdFromHref(artifactHref);
  if (!id) {
    return null;
  }
  return `${distributionBaseUrl.replace(/\/+$/, "")}/${id}/`;
}
