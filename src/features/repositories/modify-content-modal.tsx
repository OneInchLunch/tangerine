import { mutateAndWait } from "@/api/resources";
import { scopeModifyRepository } from "@/api/gateway";
import type { QueryParams } from "@/api/types";
import type { RepositoryDetail, RepositoryVersion } from "@/api/types";
import { FormError, InlineAlert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { checkboxClassName } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { SubmitButton } from "@/components/ui/submit-button";
import { useApiList, useApiRoot, useRepositoryVersions } from "@/hooks/queries";
import { useScopedMutation } from "@/hooks/use-scoped-mutation";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  contentMatchesQuery,
  contentPrimaryLabel,
  contentSecondaryLabel,
} from "@/lib/content-labels";
import { contentSearchConfig } from "@/lib/content-search";
import { contentTypeEntries, type ContentTypeEntry } from "@/lib/content-types";
import { errorMessage } from "@/lib/errors";
import { truncate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";
import { Check, Search } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

type ContentRow = Record<string, unknown> & { pulp_href?: string };

type Mode = "add" | "remove";

const UNIT_PAGE_SIZE = 50;

function rowHref(row: ContentRow): string | null {
  return typeof row.pulp_href === "string" && row.pulp_href ? row.pulp_href : null;
}

export function ModifyContentModal({
  repository,
  onClose,
}: {
  repository: RepositoryDetail;
  onClose: () => void;
}) {
  const repositoryHref = repository.pulp_href ?? "";
  const apiRoot = useApiRoot();
  const versions = useRepositoryVersions(repositoryHref, { limit: 100 });
  const contentTypes = useMemo(() => contentTypeEntries(apiRoot.data), [apiRoot.data]);

  const [baseVersionHref, setBaseVersionHref] = useState("");
  const [entryKey, setEntryKey] = useState("");
  const [mode, setMode] = useState<Mode>("add");
  const [searchInput, setSearchInput] = useState("");
  const [limit, setLimit] = useState(UNIT_PAGE_SIZE);
  const [addHrefs, setAddHrefs] = useState<string[]>([]);
  const [removeHrefs, setRemoveHrefs] = useState<string[]>([]);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const entry = contentTypes.find((item) => item.key === entryKey);
  const searchConfig = entry ? contentSearchConfig(entry.plugin, entry.type) : null;
  // Prefer the freshly fetched newest version over the repository record, which
  // may still carry the previous latest_version_href after a modify task.
  const effectiveBaseVersion =
    baseVersionHref || versions.data?.results[0]?.pulp_href || repository.latest_version_href || "";

  const params = useMemo<QueryParams>(() => {
    const next: QueryParams = { limit };
    if (searchConfig?.parameter && debouncedSearch.trim()) {
      next[searchConfig.parameter] = debouncedSearch.trim();
    }
    if (mode === "remove" && effectiveBaseVersion) {
      next.repository_version = effectiveBaseVersion;
    }
    return next;
  }, [debouncedSearch, effectiveBaseVersion, limit, mode, searchConfig?.parameter]);

  const units = useApiList<ContentRow>(entry?.key ?? "", params, {
    enabled: Boolean(entry),
  });

  const visibleRows = useMemo(() => {
    const rows = units.data?.results ?? [];
    if (!entry || searchConfig?.parameter) {
      return rows;
    }
    return rows.filter((row) => contentMatchesQuery(row, debouncedSearch));
  }, [debouncedSearch, entry, searchConfig?.parameter, units.data]);

  const selectedHrefs = mode === "add" ? addHrefs : removeHrefs;
  const selection = new Set(selectedHrefs);

  function toggleMode(next: Mode) {
    setMode(next);
    setLimit(UNIT_PAGE_SIZE);
    setSearchInput("");
  }

  function toggleUnit(href: string) {
    const setter = mode === "add" ? setAddHrefs : setRemoveHrefs;
    setter((current) =>
      current.includes(href) ? current.filter((item) => item !== href) : [...current, href],
    );
  }

  function selectEntry(nextKey: string) {
    setEntryKey(nextKey);
    setLimit(UNIT_PAGE_SIZE);
    setSearchInput("");
  }

  const modify = useScopedMutation<unknown, Record<string, unknown>>({
    scope: (body, csrfToken) => scopeModifyRepository(repositoryHref, body, csrfToken),
    direct: (body) => mutateAndWait(`${repositoryHref}modify/`, { method: "POST", body }),
    invalidation: [
      queryKeys.repository(repositoryHref),
      queryKeys.repositoryVersions(repositoryHref),
      queryKeys.repositoryContentAll,
      queryKeys.repositoryDistributions(repositoryHref),
      queryKeys.counts.all,
    ],
    successMessage: "Repository content updated",
    errorMode: "inline",
    onSuccess: onClose,
  });

  const overlap = addHrefs.filter((href) => removeHrefs.includes(href));
  const canSubmit =
    Boolean(effectiveBaseVersion) &&
    Boolean(entry) &&
    (addHrefs.length > 0 || removeHrefs.length > 0) &&
    overlap.length === 0 &&
    !modify.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    const body: Record<string, unknown> = { base_version: effectiveBaseVersion };
    if (addHrefs.length) {
      body.add_content_units = addHrefs;
    }
    if (removeHrefs.length) {
      body.remove_content_units = removeHrefs;
    }
    modify.mutate(body);
  }

  const typeOptions = contentTypes.map((item: ContentTypeEntry) => ({
    value: item.key,
    label: `${item.plugin} · ${item.type}`,
  }));
  const versionOptions = (versions.data?.results ?? []).map((version: RepositoryVersion) => ({
    value: version.pulp_href ?? "",
    label: `Version ${version.number} — ${version.pulp_created ? new Date(version.pulp_created).toLocaleString() : "unknown time"}`,
  }));

  return (
    <Modal
      open
      onClose={onClose}
      title="Modify repository content"
      description={`Create a new version of ${repository.name} by adding or removing content units.`}
      className="max-w-3xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={modify.isPending}>
            Cancel
          </Button>
          <SubmitButton
            form="modify-content-form"
            isSubmitting={modify.isPending}
            label="Apply changes"
            busyLabel="Applying…"
            icon={Check}
            disabled={!canSubmit}
          />
        </>
      }
    >
      <form id="modify-content-form" className="space-y-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Combobox
            id="modify-content-base-version"
            label="Base version"
            value={effectiveBaseVersion}
            onChange={setBaseVersionHref}
            options={versionOptions}
            placeholder={versions.isLoading ? "Loading versions…" : "Select a version"}
            isLoading={versions.isLoading}
            isError={versions.isError}
            onRetry={() => void versions.refetch()}
            helper="The new version starts from this snapshot."
          />
          <Combobox
            id="modify-content-type"
            label="Content type"
            value={entryKey}
            onChange={selectEntry}
            options={typeOptions}
            placeholder={apiRoot.isLoading ? "Discovering content types…" : "Select a content type"}
            isLoading={apiRoot.isLoading}
            isError={apiRoot.isError}
            onRetry={() => void apiRoot.refetch()}
            helper="Only units of one content type can be selected at a time."
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-zinc-200 p-1 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => toggleMode("add")}
            aria-pressed={mode === "add"}
            className={cn(
              "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              mode === "add"
                ? "bg-orange-600 text-white"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
            )}
          >
            Add content {addHrefs.length ? `(${addHrefs.length})` : ""}
          </button>
          <button
            type="button"
            onClick={() => toggleMode("remove")}
            aria-pressed={mode === "remove"}
            disabled={!effectiveBaseVersion}
            className={cn(
              "flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              mode === "remove"
                ? "bg-red-600 text-white"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
            )}
          >
            Remove content {removeHrefs.length ? `(${removeHrefs.length})` : ""}
          </button>
        </div>

        {mode === "remove" ? (
          <InlineAlert tone="info" compact>
            Showing units present in the selected base version. Removing a unit creates a new
            version without it; earlier versions are unchanged.
          </InlineAlert>
        ) : null}

        {entry ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={
                  searchConfig?.parameter
                    ? searchConfig.placeholder
                    : "Filter this page of content units…"
                }
                aria-label="Search content units"
                className="pl-9"
              />
            </div>

            {units.isError ? (
              <FormError>
                {errorMessage(units.error, "Content units could not be loaded.")}
              </FormError>
            ) : units.isLoading ? (
              <div className="flex items-center justify-center rounded-lg border border-dashed border-zinc-200 py-8 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <Spinner className="mr-2" />
                Loading content units…
              </div>
            ) : visibleRows.length ? (
              <div className="max-h-72 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                {visibleRows.map((row) => {
                  const href = rowHref(row);
                  if (!href) {
                    return null;
                  }
                  const checked = selection.has(href);
                  const primary = contentPrimaryLabel(row, entry);
                  return (
                    <label
                      key={href}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 px-3 py-2 text-xs transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900",
                        checked && "bg-orange-50/70 dark:bg-orange-950/20",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleUnit(href)}
                        className={checkboxClassName}
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-zinc-800 dark:text-zinc-200">
                          {primary}
                        </span>
                        <span className="block truncate font-mono text-micro text-zinc-400 dark:text-zinc-500">
                          {contentSecondaryLabel(row, entry)}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                No content units match this search.
              </p>
            )}

            {units.data?.next ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLimit((current) => current + UNIT_PAGE_SIZE)}
                disabled={units.isFetching}
              >
                {units.isFetching ? <Spinner /> : null}
                Load more units
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            Choose a content type to browse its units.
          </p>
        )}

        {addHrefs.length || removeHrefs.length ? (
          <div className="space-y-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {addHrefs.length ? <Badge tone="success">{addHrefs.length} to add</Badge> : null}
              {removeHrefs.length ? (
                <Badge tone="danger">{removeHrefs.length} to remove</Badge>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setAddHrefs([]);
                  setRemoveHrefs([]);
                }}
              >
                Clear selection
              </Button>
            </div>
            <div className="flex flex-wrap gap-1">
              {[...addHrefs, ...removeHrefs].map((href) => (
                <Badge key={href} tone="neutral" className="font-mono">
                  {truncate(href, 42)}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        {overlap.length ? (
          <FormError>
            A content unit cannot be added and removed in the same change. Remove it from one of the
            lists.
          </FormError>
        ) : null}
        {modify.error ? (
          <FormError>
            {errorMessage(modify.error, "The repository could not be modified.")}
          </FormError>
        ) : null}
      </form>
    </Modal>
  );
}
