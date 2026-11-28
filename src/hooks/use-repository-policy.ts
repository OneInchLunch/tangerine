import { useRemote, useRepository } from "@/hooks/queries";
import { checkpointUnavailableReason, isOnDemandContentPolicy } from "@/lib/repository-policy";

/** Resolve the download policy of a remote and whether checkpoints are safe. */
export function useRemoteContentPolicy(remoteHref: string | undefined) {
  const remote = useRemote(remoteHref);
  const policy = typeof remote.data?.policy === "string" ? remote.data.policy : undefined;
  return {
    remote,
    policy,
    onDemand: isOnDemandContentPolicy(policy),
    reason: checkpointUnavailableReason(policy),
    isLoading: Boolean(remoteHref) && remote.isLoading,
  };
}

/** Resolve a repository's attached remote and its checkpoint safety. */
export function useRepositoryContentPolicy(repositoryHref: string | undefined) {
  const repository = useRepository(repositoryHref);
  return {
    repository,
    ...useRemoteContentPolicy(
      typeof repository.data?.remote === "string" ? repository.data.remote : undefined,
    ),
  };
}
