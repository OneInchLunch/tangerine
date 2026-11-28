import { contentPluginLabel, contentTypeLabel } from "./content-labels";

export interface ContentTypeEntry {
  /** API root key, for example `content/file/files/`. */
  key: string;
  plugin: string;
  type: string;
}

/**
 * Content types are discovered from the Pulp API root. `/content/` itself is
 * empty, so each plugin registers one entry per concrete content endpoint.
 */
export function contentTypeEntries(root: Record<string, string> | undefined): ContentTypeEntry[] {
  if (!root) {
    return [];
  }
  return Object.entries(root)
    .filter(([key]) => key.startsWith("content/"))
    .map(([key]) => {
      const parts = key.split("/");
      return {
        key,
        plugin: parts[1] ?? "core",
        type: parts.slice(2).filter(Boolean).join("/") || "content",
      };
    })
    .sort(
      (a, b) =>
        contentPluginLabel(a.plugin).localeCompare(contentPluginLabel(b.plugin)) ||
        contentTypeLabel(a.type).localeCompare(contentTypeLabel(b.type)),
    );
}
