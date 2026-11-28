export interface PluginAvailability {
  /** Repository count for the plugin's repository type(s), or undefined when unknown. */
  repositoryCount: number | undefined;
  /** Content count per content type; undefined means the count is unknown. */
  contentCounts: Array<number | undefined>;
}

/**
 * A plugin stays visible when it has a repository (even an empty one) or any
 * content. Unknown counts keep the plugin visible so a slow or failed count
 * request never hides something the user can still browse or upload to.
 */
export function pluginIsVisible({ repositoryCount, contentCounts }: PluginAvailability): boolean {
  if (repositoryCount === undefined || repositoryCount > 0) {
    return true;
  }
  if (contentCounts.length === 0) {
    return false;
  }
  return contentCounts.some((count) => count === undefined || count > 0);
}
