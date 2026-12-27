import type { AvatarOfferResult, Item } from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import type { UnifiedMatchesBulkOfferTerms } from '../components/UnifiedGamesBulkOfferReviewSheet';
import type { BulkOfferSubmissionItem } from '../hooks/useBulkOfferWorkflow';
import {
  UnifiedMatchesOfferResultStatus,
  type UnifiedMatchesOfferResult,
  type UnifiedMatchesSelectionItem,
} from '../selection/types';

const getOfferResultStatus = (
  outcome: string | null | undefined,
): UnifiedMatchesOfferResultStatus => {
  switch (outcome) {
    case UnifiedMatchesOfferResultStatus.Succeeded:
      return UnifiedMatchesOfferResultStatus.Succeeded;
    case UnifiedMatchesOfferResultStatus.RetryableFailed:
      return UnifiedMatchesOfferResultStatus.RetryableFailed;
    case UnifiedMatchesOfferResultStatus.TerminalFailed:
      return UnifiedMatchesOfferResultStatus.TerminalFailed;
    case UnifiedMatchesOfferResultStatus.NotAttempted:
      return UnifiedMatchesOfferResultStatus.NotAttempted;
    case UnifiedMatchesOfferResultStatus.Indeterminate:
    case null:
    case undefined:
    default:
      return UnifiedMatchesOfferResultStatus.Indeterminate;
  }
};

const getRequestItem = ({ selection, idempotencyKey }: BulkOfferSubmissionItem): Item => {
  if (!idempotencyKey || !selection.licensingTarget) {
    throw new Error('Avatar offers require a valid target and idempotency key');
  }
  const { contentId, contentType, sourceReference } = selection.licensingTarget;
  if (!Number.isSafeInteger(contentId) || contentId <= 0) {
    throw new Error('Avatar offers require a positive safe target ID');
  }
  return {
    clientIdempotencyKey: idempotencyKey,
    ...(contentType === 'asset' ? { assetId: contentId } : { bundleId: contentId }),
    // TODO - aquach - MUS-3009 - Require Rights provenance before broad rollout.
    ...(sourceReference ? { sourceReference } : {}),
  };
};

const doesResultMatchRequest = (result: AvatarOfferResult, request: Item): boolean =>
  result.clientIdempotencyKey === request.clientIdempotencyKey &&
  (result.assetId ?? undefined) === request.assetId &&
  (result.bundleId ?? undefined) === request.bundleId;

const mapResult = (
  selection: UnifiedMatchesSelectionItem,
  request: Item,
  result: AvatarOfferResult | undefined,
): UnifiedMatchesOfferResult => {
  const isMatchingResult = !!result && doesResultMatchRequest(result, request);
  let status = isMatchingResult
    ? getOfferResultStatus(result.outcome)
    : UnifiedMatchesOfferResultStatus.Indeterminate;
  if (status === UnifiedMatchesOfferResultStatus.Succeeded && !result?.agreementId) {
    status = UnifiedMatchesOfferResultStatus.Indeterminate;
  }
  const isRetryable =
    isMatchingResult && typeof result.retryable === 'boolean'
      ? result.retryable
      : status === UnifiedMatchesOfferResultStatus.RetryableFailed ||
        status === UnifiedMatchesOfferResultStatus.Indeterminate ||
        status === UnifiedMatchesOfferResultStatus.NotAttempted;

  return {
    selection,
    status,
    agreementId:
      status === UnifiedMatchesOfferResultStatus.Succeeded
        ? (result?.agreementId ?? undefined)
        : undefined,
    errorCode:
      isMatchingResult && result?.error && result.error !== 'INVALID' ? result.error : undefined,
    isRetryable,
  };
};

const submitAvatarBatchOffers = async (
  accountId: string,
  items: readonly BulkOfferSubmissionItem[],
  terms: UnifiedMatchesBulkOfferTerms,
): Promise<readonly UnifiedMatchesOfferResult[]> => {
  if (!accountId) {
    throw new Error('Avatar offers require a Rights account');
  }
  const requestItems = items.map(getRequestItem);
  const response = await contentLicensingClient.batchCreateAvatarOffers(accountId, {
    ...terms,
    items: requestItems,
  });
  return items.map(({ selection }, index) =>
    mapResult(selection, requestItems[index], response.results?.[index] ?? undefined),
  );
};

export default submitAvatarBatchOffers;
