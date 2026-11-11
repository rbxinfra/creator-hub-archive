import type { Result as BatchPromoteResult } from '@rbx/client-content-licensing-api/v1';
import {
  UnifiedMatchesOfferResultStatus,
  type UnifiedMatchesOfferResult,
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
  candidateIds: readonly string[],
  results: readonly BatchPromoteResult[] | null | undefined,
): UnifiedMatchesOfferResult[] =>
  candidateIds.map((candidateId, index) => {
    const result = results?.[index];
    const hasMatchingCandidateId = result?.agreementCandidateId === candidateId;
    const status = hasMatchingCandidateId
      ? getOfferResultStatus(result.outcome)
      : UnifiedMatchesOfferResultStatus.Indeterminate;

    return {
      selectionId: candidateId,
      status,
      agreementId:
        status === UnifiedMatchesOfferResultStatus.Succeeded
          ? (result?.agreementId ?? undefined)
          : undefined,
      errorMessage: result?.error && result.error !== 'INVALID' ? result.error : undefined,
    };
  });

export default mapBatchOfferResults;
