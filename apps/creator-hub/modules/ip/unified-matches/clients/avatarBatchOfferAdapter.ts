import type { UnifiedMatchesBulkOfferTerms } from '../components/UnifiedGamesBulkOfferReviewSheet';
import type { BulkOfferSubmissionItem } from '../hooks/useBulkOfferWorkflow';
import {
  UnifiedMatchesOfferResultStatus,
  type UnifiedMatchesOfferResult,
} from '../selection/types';

export const isAvatarBatchOfferContractAvailable = (): boolean => false;

const submitAvatarBatchOffers = async (
  items: readonly BulkOfferSubmissionItem[],
  terms: UnifiedMatchesBulkOfferTerms,
): Promise<readonly UnifiedMatchesOfferResult[]> => {
  void terms;
  // TODO - MUS-2845 - aquach - Connect Avatar batch offer API.
  return items.map(({ selection }) => ({
    selection,
    status: UnifiedMatchesOfferResultStatus.NotAttempted,
    isRetryable: true,
  }));
};

export default submitAvatarBatchOffers;
