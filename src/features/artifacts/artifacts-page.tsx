import type { Artifact, Distribution } from "@/api/types";
import { useApiDataPane } from "@/components/api-data-pane";
import { InlineAlert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { ResourceList, type ResourceColumn } from "@/components/resource-list";
import { useApiList } from "@/hooks/queries";
import { artifactDownloadUrl } from "@/lib/artifacts";
import { formatBytes, formatRelative, truncate } from "@/lib/format";
import { entityIcons } from "@/lib/icons";
import { Braces, ExternalLink } from "lucide-react";

function artifactMatches(artifact: Artifact, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return [artifact.file, artifact.md5, artifact.sha1, artifact.sha256, artifact.prn]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(needle));
}

function columnsFor(
  distribution: Distribution | undefined,
  onOpenApiData: (artifact: Artifact) => void,
): ResourceColumn<Artifact>[] {
  return [
    {
      header: "Artifact",
      cell: (artifact) => {
        const href = artifactDownloadUrl(artifact.file, artifact.pulp_href, distribution?.base_url);
        return (
          <div className="min-w-0">
            {artifact.file ? (
              href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  title={artifact.file}
                  className="block max-w-[28rem] truncate font-mono text-xs text-orange-600 underline-offset-2 hover:underline dark:text-orange-400"
                >
                  {truncate(artifact.file, 64)}
                </a>
              ) : (
                <span
                  title={artifact.file}
                  className="block max-w-[28rem] truncate font-mono text-xs text-zinc-500 dark:text-zinc-400"
                >
                  {truncate(artifact.file, 64)}
                </span>
              )
            ) : (
              <p className="text-xs text-zinc-400">No stored file</p>
            )}
            <p className="truncate font-mono text-micro text-zinc-400 dark:text-zinc-500">
              {artifact.sha256 ? `sha256:${truncate(artifact.sha256, 40)}` : (artifact.prn ?? "—")}
            </p>
          </div>
        );
      },
    },
    {
      header: "Size",
      cell: (artifact) => (
        <span className="text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
          {artifact.size === undefined || artifact.size === null ? "—" : formatBytes(artifact.size)}
        </span>
      ),
    },
    {
      header: "Checksums",
      className: "hidden lg:table-cell",
      cell: (artifact) => (
        <div className="flex flex-wrap gap-1">
          {artifact.md5 ? (
            <Badge tone="neutral" className="font-mono" title={artifact.md5}>
              md5 {truncate(artifact.md5, 10)}
            </Badge>
          ) : null}
          {artifact.sha1 ? (
            <Badge tone="neutral" className="font-mono" title={artifact.sha1}>
              sha1 {truncate(artifact.sha1, 10)}
            </Badge>
          ) : null}
          {!artifact.md5 && !artifact.sha1 ? (
            <span className="text-xs text-zinc-400">—</span>
          ) : null}
        </div>
      ),
    },
    {
      header: "Created",
      className: "hidden md:table-cell text-xs text-zinc-500 dark:text-zinc-400",
      cell: (artifact) => formatRelative(artifact.pulp_created),
    },
    {
      header: "",
      className: "w-20",
      cell: (artifact) => {
        const href = artifactDownloadUrl(artifact.file, artifact.pulp_href, distribution?.base_url);
        return (
          <div className="flex items-center justify-end gap-1">
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={`Download artifact ${truncate(artifact.sha256 ?? artifact.file, 20)}`}
                title="Download artifact"
                className="inline-flex size-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <ExternalLink className="size-3.5" />
              </a>
            ) : null}
            {artifact.pulp_href ? (
              <IconButton
                label={`View API data for ${truncate(artifact.sha256 ?? artifact.file, 20)}`}
                title="View API data"
                icon={Braces}
                onClick={() => onOpenApiData(artifact)}
              />
            ) : null}
          </div>
        );
      },
    },
  ];
}

export function ArtifactsPage() {
  const { openApiData } = useApiDataPane();
  const artifactDistribution = useApiList<Distribution>("distributions/core/artifacts", {});
  const distribution = artifactDistribution.data?.results[0];
  const downloadsUnavailable =
    artifactDistribution.isSuccess && (artifactDistribution.data?.count ?? 0) === 0;

  return (
    <div className="space-y-5">
      {downloadsUnavailable ? (
        <InlineAlert tone="info" title="Artifacts are served from external storage">
          This Pulp installation uses an object-storage backend without a core artifact
          distribution, so the stored path is not downloadable from Pulp. Retrieve the object from
          your storage backend by its key.
        </InlineAlert>
      ) : null}
      <ResourceList<Artifact>
        title="Artifacts"
        description="Content-addressed files stored by Pulp. Search filters the loaded page by checksum or path."
        endpoint="artifacts"
        icon={entityIcons.artifacts}
        params={{ ordering: "-pulp_created" }}
        columns={columnsFor(distribution, (artifact) => {
          if (artifact.pulp_href) {
            openApiData({
              href: artifact.pulp_href,
              title: artifact.sha256 ? `sha256:${truncate(artifact.sha256, 20)}` : "Artifact",
            });
          }
        })}
        getRowKey={(artifact) => artifact.pulp_href ?? artifact.prn ?? artifact.sha256 ?? ""}
        clientFilter={artifactMatches}
        liveSearch
        searchPlaceholder="Filter this page by checksum or path…"
        countLabel={(count) => `${count} ${count === 1 ? "artifact" : "artifacts"}`}
        emptyTitle="No artifacts"
        emptyDescription="Artifacts are created when content is uploaded or synchronized into a repository."
      />
    </div>
  );
}
