import type { FieldDescriptor } from "@/lib/field-descriptors";

export interface ContentGuardDefinition {
  /** `<component>.<type>`, matching the href segment pair. */
  id: string;
  label: string;
  description: string;
  apiPath: string;
  fields: FieldDescriptor[];
}

/**
 * Content guard types that can be created from the UI. Composite guards are
 * listed when they already exist but are not created here because they need a
 * set of existing guard hrefs.
 */
export const CONTENT_GUARDS: ContentGuardDefinition[] = [
  {
    id: "core.content_redirect",
    label: "Content redirect",
    description: "Redirect unauthenticated requests to the configured login page.",
    apiPath: "contentguards/core/content_redirect/",
    fields: [],
  },
  {
    id: "core.envvar_header",
    label: "Environment header",
    description: "Require a request header whose value matches a server environment variable.",
    apiPath: "contentguards/core/envvar_header/",
    fields: [
      {
        key: "header_name",
        label: "Header name",
        type: "text",
        required: true,
        placeholder: "X-Content-Guard",
      },
      {
        key: "env_var",
        label: "Environment variable",
        type: "text",
        required: true,
        placeholder: "CONTENT_GUARD_TOKEN",
        help: "Pulp compares the header value with this environment variable on the content app.",
      },
    ],
  },
  {
    id: "certguard.x509",
    label: "X.509 certificate",
    description: "Require a client certificate signed by the configured CA.",
    apiPath: "contentguards/certguard/x509/",
    fields: [
      {
        key: "ca_certificate",
        label: "CA certificate",
        type: "text-area",
        required: true,
        placeholder: "-----BEGIN CERTIFICATE-----",
        help: "PEM-encoded CA certificate. Paste the full block, including the BEGIN and END lines.",
      },
    ],
  },
  {
    id: "certguard.rhsm",
    label: "Red Hat Subscription Manager",
    description: "Validate the RHSM entitlement header against the configured CA.",
    apiPath: "contentguards/certguard/rhsm/",
    fields: [
      {
        key: "ca_certificate",
        label: "CA certificate",
        type: "text-area",
        required: true,
        placeholder: "-----BEGIN CERTIFICATE-----",
        help: "PEM-encoded CA certificate used to verify the RHSM entitlement certificate.",
      },
    ],
  },
];

const GUARDS_BY_ID = new Map(CONTENT_GUARDS.map((guard) => [guard.id, guard]));

const EXTRA_LABELS: Record<string, string> = {
  "core.composite": "Composite",
};

/** Resolve `<component>.<type>` from a content guard href. */
export function contentGuardIdFromHref(href?: string | null): string {
  const match = href?.match(/\/contentguards\/([^/]+)\/([^/]+)\//);
  return match ? `${match[1]}.${match[2]}` : "unknown";
}

export function contentGuardLabel(id: string): string {
  return GUARDS_BY_ID.get(id)?.label ?? EXTRA_LABELS[id] ?? id;
}

export function contentGuardDefinition(id: string): ContentGuardDefinition | undefined {
  return GUARDS_BY_ID.get(id);
}

export function contentGuardOptions(): Array<{
  value: string;
  label: string;
  description: string;
}> {
  return CONTENT_GUARDS.map((guard) => ({
    value: guard.id,
    label: guard.label,
    description: guard.description,
  }));
}
