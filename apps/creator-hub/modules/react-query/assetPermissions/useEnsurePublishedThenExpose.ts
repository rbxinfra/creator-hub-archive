import { useMutation } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { isPublishBeforeExposeEnabled } from '@generated/flags/contentAccessAndInventory';
import type { AssetPublishState } from '@modules/clients/assetsupload';
import assetsUploadApiClient, { AssetVersionState } from '@modules/clients/assetsupload';
import { pollForCompletedOperation } from '@modules/clients/assetsUploadPolling';

const FIRST_POLL_ATTEMPT = 0;

export enum PublishBlockedReason {
  ModerationRejected = 'moderationRejected',
  NotPermitted = 'notPermitted',
  /** Still running server-side. It was not cancelled. */
  StillPublishing = 'stillPublishing',
}

type EnsurePublishedThenExposeOutcome<TExposeResult> =
  | { status: 'exposed'; result: TExposeResult }
  | { status: 'blocked'; reason: PublishBlockedReason };

export type UseEnsurePublishedThenExposeArgs = {
  assetId: number;
};

/** Passed per call so each caller can build its own request. */
type ExposeThunk<TExposeResult> = () => Promise<TExposeResult>;

/*
 * TODO: A Rejected latest version could fall back to an older published version, but that needs
 * a "has any published version" signal the service does not expose. Blocking is the safe default.
 */
function isAlreadyExposable(state: AssetPublishState): boolean {
  return state.latestVersionState === AssetVersionState.Published;
}

/**
 * The backend collapses several failures into one error code, so classify from state instead.
 * A request that never started means we were refused; one that started is merely slow.
 */
function classifyBlocked(
  state: AssetPublishState,
  publishRequestStarted: boolean,
): PublishBlockedReason {
  if (state.latestVersionState === AssetVersionState.Rejected) {
    return PublishBlockedReason.ModerationRejected;
  }
  return publishRequestStarted
    ? PublishBlockedReason.StillPublishing
    : PublishBlockedReason.NotPermitted;
}

/**
 * Publishes an asset's latest version, if needed, before running an exposure action.
 *
 * A draft version only loads inside the account that owns it, so exposing one leaves the recipient
 * with nothing to load. We publish it for them silently, with no extra step.
 */
export default function useEnsurePublishedThenExpose<TExposeResult>({
  assetId,
}: UseEnsurePublishedThenExposeArgs) {
  const { ready: flagReady, value: flagEnabled } = useFlag(isPublishBeforeExposeEnabled);
  // Fail closed: an unloaded or disabled flag counts as off, so a flag-service problem never
  // triggers an irreversible publish. Exposing a draft is rejected server-side regardless, so
  // skipping while the flag loads (a brief window at app start) costs UX polish, not correctness.
  const publishBeforeExposeEnabled = flagReady && flagEnabled;

  const mutation = useMutation({
    mutationFn: async (
      expose: ExposeThunk<TExposeResult>,
    ): Promise<EnsurePublishedThenExposeOutcome<TExposeResult>> => {
      if (!publishBeforeExposeEnabled) {
        return { status: 'exposed', result: await expose() };
      }

      // Needed anyway for the version number that :changeState requires.
      const state = await assetsUploadApiClient.getAssetPublishState(assetId);

      if (isAlreadyExposable(state)) {
        return { status: 'exposed', result: await expose() };
      }

      if (state.latestVersionState === AssetVersionState.Rejected) {
        return { status: 'blocked', reason: PublishBlockedReason.ModerationRejected };
      }

      // The operation decides whether the publish happened; re-reading state here races the write.
      let publishRequestStarted = false;
      try {
        const operationId = await assetsUploadApiClient.publishAssetVersionAndGetOperationId(
          assetId,
          state.latestVersionNumber,
        );
        publishRequestStarted = true;
        // Throws on timeout: never expose on a publish we did not see complete. It keeps running.
        await pollForCompletedOperation(operationId, FIRST_POLL_ATTEMPT);
      } catch {
        // Either the request was refused or the operation errored; a fresh read tells us which.
        const failedState = await assetsUploadApiClient.getAssetPublishState(assetId);
        // The call threw, but the publish may still have landed (e.g. a dropped poll response).
        // If state now reads published, honor it rather than blocking a usable asset.
        if (isAlreadyExposable(failedState)) {
          return { status: 'exposed', result: await expose() };
        }
        return {
          status: 'blocked',
          reason: classifyBlocked(failedState, publishRequestStarted),
        };
      }

      // If the publish silently failed, the expose endpoint's own check rejects the grant.
      return { status: 'exposed', result: await expose() };
    },
  });

  return {
    ensurePublishedThenExpose: mutation.mutateAsync,
    // For surfaces that add a publish affordance and must hide it while the flag is off.
    isPublishBeforeExposeEnabled: publishBeforeExposeEnabled,
    isPending: mutation.isPending,
  };
}
