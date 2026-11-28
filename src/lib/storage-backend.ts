import type { Status } from "@/api/types";
import type { PulpStorageConfig } from "@/lib/config";

export interface StorageBackendSummary {
  label: string;
  detail: string;
  objectStorage: boolean;
}

/**
 * Describe Pulp's artifact storage backend. The Helm chart reads the Pulp CR's
 * `spec.storage_type`; without that (GitOps, compose, no CR) fall back to the
 * metrics Pulp reports in `/status/`.
 */
export function summarizeStorageBackend(
  config: PulpStorageConfig,
  status?: Pick<Status, "storage">,
): StorageBackendSummary {
  if (config.known && config.backend !== "unknown") {
    switch (config.backend) {
      case "file":
        return {
          label: "Local filesystem",
          detail: "Filesystem usage reported by Pulp.",
          objectStorage: false,
        };
      case "s3":
        return {
          label: "S3 object storage",
          detail: "S3 object storage; Pulp does not expose free-space metrics.",
          objectStorage: true,
        };
      case "azure":
        return {
          label: "Azure Blob storage",
          detail: "Azure Blob storage; Pulp does not expose free-space metrics.",
          objectStorage: true,
        };
    }
  }

  const storage = status?.storage;
  if (storage && (storage.total !== null || storage.free !== null)) {
    return {
      label: "Local filesystem",
      detail: "Filesystem usage reported by Pulp.",
      objectStorage: false,
    };
  }
  if (storage) {
    return {
      label: "Object storage",
      detail: "Object storage; Pulp does not expose free-space metrics.",
      objectStorage: true,
    };
  }
  return {
    label: "Unknown",
    detail: "Pulp did not report a storage backend.",
    objectStorage: false,
  };
}
