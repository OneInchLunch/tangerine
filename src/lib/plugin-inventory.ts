import type { Status } from "@/api/types";
import { PLUGINS } from "@/lib/plugins";

export interface PluginCatalogEntry {
  component: string;
  name: string;
  package: string;
  description: string;
}

/** Plugins that are not repository-content plugins but still appear in status. */
const EXTRA_PLUGIN_CATALOG: PluginCatalogEntry[] = [
  {
    component: "certguard",
    name: "Certguard",
    package: "pulpcore",
    description: "X.509 certificate-based content guards (bundled with pulpcore)",
  },
  {
    component: "2to3_migration",
    name: "Pulp 2 to Pulp 3 migration",
    package: "pulp-2to3-migration",
    description: "Migration tooling for moving content from Pulp 2 to Pulp 3",
  },
  {
    component: "ostree",
    name: "OSTree",
    package: "pulp-ostree",
    description: "OSTree commits and refs",
  },
];

/** Known Pulp plugin components, including ones not installed in this image. */
export const PLUGIN_CATALOG: PluginCatalogEntry[] = [
  ...PLUGINS.map((plugin) => ({
    component: plugin.component,
    name: plugin.label,
    package: plugin.package,
    description: plugin.description,
  })),
  ...EXTRA_PLUGIN_CATALOG,
];

const CATALOG_BY_COMPONENT = new Map(
  PLUGIN_CATALOG.map((entry) => [entry.component, entry] as const),
);
const PLUGIN_BY_COMPONENT = new Map(PLUGINS.map((plugin) => [plugin.component, plugin] as const));

export interface PluginInventoryRow extends PluginCatalogEntry {
  version: string | null;
  /** Repository count for this plugin's repository type, when it has one. */
  repositoryCount: number | null;
  inUse: boolean;
}

function humanizeComponent(component: string): string {
  const label = component.replace(/_/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** All content plugins reported by Pulp, with their repository usage. */
export function buildPluginInventory(
  versions: Status["versions"],
  repositoryCounts: Map<string, number | undefined>,
): PluginInventoryRow[] {
  const seen = new Set<string>();
  const rows: PluginInventoryRow[] = [];
  for (const item of versions) {
    if (item.component === "core" || seen.has(item.component)) {
      continue;
    }
    seen.add(item.component);
    const catalog = CATALOG_BY_COMPONENT.get(item.component);
    const plugin = PLUGIN_BY_COMPONENT.get(item.component);
    const count = plugin ? repositoryCounts.get(plugin.id) : undefined;
    rows.push({
      component: item.component,
      name: catalog?.name ?? humanizeComponent(item.component),
      package: catalog?.package ?? item.package,
      description:
        catalog?.description ?? "Plugin reported by Pulp. Add a catalog entry to describe it.",
      version: item.version,
      repositoryCount: count ?? (plugin ? 0 : null),
      inUse: (count ?? 0) > 0,
    });
  }
  rows.sort((left, right) => left.name.localeCompare(right.name));
  return rows;
}
