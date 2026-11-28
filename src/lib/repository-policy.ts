/** Content policy helpers for repository remotes. */

export function isOnDemandContentPolicy(policy?: string | null): boolean {
  return policy === "on_demand" || policy === "streamed";
}

/**
 * Checkpoint publications and checkpoint distributions are only safe when Pulp
 * already has every artifact. On-demand and streamed remotes fetch artifacts
 * lazily, so a checkpoint can expose metadata that points at content the
 * content app cannot serve yet.
 */
export function checkpointUnavailableReason(policy?: string | null): string | undefined {
  if (!isOnDemandContentPolicy(policy)) {
    return undefined;
  }
  const mode = policy === "streamed" ? "streamed" : "on-demand";
  return `Checkpoints are unavailable for ${mode} content. Pulp fetches artifacts lazily, so checkpoint metadata can point at content that is not downloaded yet and clients can receive 404s. Use an immediate remote if you need checkpoints.`;
}
