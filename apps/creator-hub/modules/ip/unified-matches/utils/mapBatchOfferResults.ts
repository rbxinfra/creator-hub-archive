import type { Result as BatchPromoteResult } from '@rbx/client-content-licensing-api/v1';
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
      return UnifiedMatchesOfferResultStatus.Indeterminate;
    default:
      return UnifiedMatchesOfferResultStatus.Indeterminate;
  }
};

const mapBatchOfferResults = (
  selections: readonly UnifiedMatchesSelectionItem[],
  results: readonly BatchPromoteResult[] | null | undefined,
): UnifiedMatchesOfferResult[] =>
  selections.map((selection, index) => {
    const result = results?.[index];
    const hasMatchingCandidateId = result?.agreementCandidateId === selection.id;
    let status = hasMatchingCandidateId
      ? getOfferResultStatus(result.outcome)
      : UnifiedMatchesOfferResultStatus.Indeterminate;
    if (status === UnifiedMatchesOfferResultStatus.Succeeded && !result?.agreementId) {
      status = UnifiedMatchesOfferResultStatus.Indeterminate;
    }
    const isRetryable =
      hasMatchingCandidateId && typeof result?.retryable === 'boolean'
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
        hasMatchingCandidateId && result?.error && result.error !== 'INVALID'
          ? result.error
          : undefined,
      isRetryable,
    };
  });

export default mapBatchOfferResults;
