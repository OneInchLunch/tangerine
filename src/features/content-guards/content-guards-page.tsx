import type { ContentGuard } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteModal } from "@/components/ui/confirm-delete-modal";
import { DescriptorFields } from "@/components/ui/descriptor-fields";
import { FormError, InlineAlert } from "@/components/ui/alert";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal, ModalCancelButton } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { ResourceList } from "@/components/resource-list";
import { usePulpDelete, usePulpWrite } from "@/hooks/use-api-mutation";
import {
  CONTENT_GUARDS,
  contentGuardDefinition,
  contentGuardIdFromHref,
  contentGuardLabel,
} from "@/lib/content-guards";
import {
  buildDescriptorBody,
  initialDescriptorValues,
  type DescriptorValues,
  FieldValueError,
} from "@/lib/field-descriptors";
import { formatApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { entityIcons } from "@/lib/icons";
import { queryKeys } from "@/lib/query-keys";
import { isDirtyValue } from "@/lib/use-form-state";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

function CreateContentGuardDialog({ onClose }: { onClose: () => void }) {
  const [definitionId, setDefinitionId] = useState(CONTENT_GUARDS[0].id);
  const definition = contentGuardDefinition(definitionId) ?? CONTENT_GUARDS[0];
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [initialValues, setInitialValues] = useState<DescriptorValues>(() =>
    initialDescriptorValues(definition.fields),
  );
  const [values, setValues] = useState<DescriptorValues>(initialValues);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const create = usePulpWrite<{ path: string; body: Record<string, unknown> }>({
    method: "POST",
    path: (vars) => vars.path,
    body: (vars) => vars.body,
    invalidation: [queryKeys.apiList.endpoint("contentguards")],
    successMessage: "Content guard created",
    errorMode: "inline",
    onSuccess: onClose,
  });

  function selectDefinition(nextId: string) {
    const next = contentGuardDefinition(nextId) ?? CONTENT_GUARDS[0];
    setDefinitionId(next.id);
    setInitialValues(initialDescriptorValues(next.fields));
    setValues(initialDescriptorValues(next.fields));
    setFieldError(null);
  }

  const dirty =
    name.trim().length > 0 || description.trim().length > 0 || isDirtyValue(values, initialValues);
  const canSubmit = Boolean(name.trim()) && !create.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    setFieldError(null);
    try {
      for (const field of definition.fields) {
        if ("required" in field && field.required && !String(values[field.key] ?? "").trim()) {
          throw new FieldValueError(field.key, `${field.label} is required.`);
        }
      }
      const body = buildDescriptorBody(definition.fields, values);
      create.mutate({
        path: definition.apiPath,
        body: {
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          ...body,
        },
      });
    } catch (caught) {
      setFieldError(
        caught instanceof FieldValueError
          ? caught.message
          : "The content guard settings are invalid.",
      );
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Create content guard"
      description="Guards run on the content app before a distribution serves content."
      className="max-w-2xl"
      busy={create.isPending}
      dirty={dirty}
      footer={
        <>
          <ModalCancelButton disabled={create.isPending}>Cancel</ModalCancelButton>
          <SubmitButton
            form="create-content-guard-form"
            isSubmitting={create.isPending}
            label="Create content guard"
            busyLabel="Creating…"
            icon={Plus}
            disabled={!canSubmit}
          />
        </>
      }
    >
      <form id="create-content-guard-form" className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="content-guard-kind">Guard type</Label>
          <Select
            id="content-guard-kind"
            value={definitionId}
            onChange={(event) => selectDefinition(event.target.value)}
            disabled={create.isPending}
          >
            {CONTENT_GUARDS.map((guard) => (
              <option key={guard.id} value={guard.id}>
                {guard.label}
              </option>
            ))}
          </Select>
          <p className="text-meta text-zinc-400 dark:text-zinc-500">{definition.description}</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="content-guard-name">Name</Label>
          <Input
            id="content-guard-name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. internal-clients"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="content-guard-description">Description</Label>
          <Textarea
            id="content-guard-description"
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Optional description"
          />
        </div>

        <DescriptorFields
          idPrefix="create-content-guard"
          fields={definition.fields}
          values={values}
          onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
          disabled={create.isPending}
        />

        <InlineAlert tone="info" compact>
          Composite guards are read-only here because they need a set of existing guards. Create
          them through API admin if required.
        </InlineAlert>

        {fieldError || create.error ? (
          <FormError>
            {fieldError ?? formatApiError(create.error, "Unable to create guard.")}
          </FormError>
        ) : null}
      </form>
    </Modal>
  );
}

export function ContentGuardsPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<ContentGuard | null>(null);
  const remove = usePulpDelete<string>({
    path: (href) => href,
    invalidation: [
      queryKeys.apiList.endpoint("contentguards"),
      queryKeys.apiList.endpoint("distributions"),
    ],
    successMessage: "Content guard deleted",
    errorMode: "inline",
    onSuccess: () => setDeleting(null),
  });

  return (
    <>
      <InlineAlert tone="info" title="What content guards do" className="mb-5">
        Content guards are evaluated by Pulp's content app before a distribution serves content.
        Attach a guard to a distribution to require a client certificate, a matching request header,
        an RHSM entitlement, or a redirect to another URL. Composite guards combine existing guards.
        Create a guard here, then select it in the distribution create or edit form.
      </InlineAlert>
      <ResourceList<ContentGuard>
        title="Content guards"
        description="Access controls that run before a distribution serves content."
        endpoint="contentguards"
        icon={entityIcons.contentGuards}
        params={{ ordering: "name" }}
        getRowKey={(guard) => guard.pulp_href ?? guard.name}
        columns={[
          {
            header: "Name",
            cell: (guard) => (
              <div className="min-w-0">
                <p className="font-medium text-zinc-900 dark:text-zinc-100">{guard.name}</p>
                <p className="font-mono text-micro text-zinc-400 dark:text-zinc-500">
                  {contentGuardIdFromHref(guard.pulp_href)}
                </p>
              </div>
            ),
          },
          {
            header: "Type",
            cell: (guard) => (
              <Badge tone={guard.pulp_href?.includes("/certguard/") ? "warning" : "info"}>
                {contentGuardLabel(contentGuardIdFromHref(guard.pulp_href))}
              </Badge>
            ),
          },
          {
            header: "Description",
            className: "hidden max-w-md lg:table-cell text-xs text-zinc-500 dark:text-zinc-400",
            cell: (guard) => guard.description || "—",
          },
          {
            header: "Created",
            className: "hidden md:table-cell text-xs text-zinc-500 dark:text-zinc-400",
            cell: (guard) => formatDateTime(guard.pulp_created),
          },
          {
            header: "",
            className: "w-10",
            cell: (guard) =>
              guard.pulp_href ? (
                <IconButton
                  label={`Delete ${guard.name}`}
                  title="Delete content guard"
                  icon={Trash2}
                  tone="danger"
                  onClick={() => {
                    remove.reset();
                    setDeleting(guard);
                  }}
                />
              ) : null,
          },
        ]}
        headerActions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Create content guard
          </Button>
        }
        countLabel={(count) => `${count} ${count === 1 ? "guard" : "guards"}`}
        emptyTitle="No content guards"
        emptyDescription="Create a guard to require a client certificate, header, or redirect for a distribution."
      />

      {createOpen ? <CreateContentGuardDialog onClose={() => setCreateOpen(false)} /> : null}

      <ConfirmDeleteModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete content guard"
        description="Distributions using this guard will stop serving protected content."
        itemName={deleting?.name ?? ""}
        nameLabel="Content guard name"
        confirmLabel="Delete content guard"
        isDeleting={remove.isPending}
        error={remove.error ? formatApiError(remove.error, "Unable to delete the guard.") : null}
        onConfirm={() => {
          if (deleting?.pulp_href) {
            remove.mutate(deleting.pulp_href);
          }
        }}
      />
    </>
  );
}
