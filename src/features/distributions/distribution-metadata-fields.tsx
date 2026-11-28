import type { ContentGuard } from "@/api/types";
import { CheckboxField } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { contentGuardIdFromHref, contentGuardLabel } from "@/lib/content-guards";

interface DistributionMetadataFieldsProps {
  idPrefix: string;
  name: string;
  onNameChange: (value: string) => void;
  basePath: string;
  onBasePathChange: (value: string) => void;
  hidden: boolean;
  onHiddenChange: (value: boolean) => void;
  autoFocusName?: boolean;
  contentGuard?: string;
  onContentGuardChange?: (value: string) => void;
  contentGuards?: ContentGuard[];
  contentGuardsLoading?: boolean;
  contentGuardsError?: boolean;
  onRetryContentGuards?: () => void;
}

/** Shared name/base-path/hidden fields for distribution create and edit. */
export function DistributionMetadataFields({
  idPrefix,
  name,
  onNameChange,
  basePath,
  onBasePathChange,
  hidden,
  onHiddenChange,
  autoFocusName = true,
  contentGuard,
  onContentGuardChange,
  contentGuards = [],
  contentGuardsLoading = false,
  contentGuardsError = false,
  onRetryContentGuards,
}: DistributionMetadataFieldsProps) {
  const basePathHelpId = `${idPrefix}-base-path-help`;

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input
          id={`${idPrefix}-name`}
          autoFocus={autoFocusName}
          required
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-base-path`}>Base path</Label>
        <Input
          id={`${idPrefix}-base-path`}
          required
          value={basePath}
          onChange={(event) => onBasePathChange(event.target.value)}
          className="font-mono"
          aria-describedby={basePathHelpId}
        />
        <p id={basePathHelpId} className="text-meta text-zinc-400 dark:text-zinc-500">
          Relative path under the content app. Do not include a leading slash.
        </p>
      </div>
      <CheckboxField
        checked={hidden}
        onChange={onHiddenChange}
        label="Hide from the content app"
        description="Hidden distributions remain available by direct URL but are not listed."
      />
      {onContentGuardChange ? (
        <Combobox
          id={`${idPrefix}-content-guard`}
          label="Content guard"
          value={contentGuard ?? ""}
          onChange={onContentGuardChange}
          options={contentGuards.map((guard) => ({
            value: guard.pulp_href ?? "",
            label: `${guard.name} (${contentGuardLabel(contentGuardIdFromHref(guard.pulp_href))})`,
          }))}
          placeholder="No content guard"
          emptyLabel="No content guard"
          pinnedLabel="Current content guard"
          isLoading={contentGuardsLoading}
          isError={contentGuardsError}
          onRetry={onRetryContentGuards}
          helper="The guard runs on the content app before this distribution serves content."
        />
      ) : null}
    </>
  );
}
