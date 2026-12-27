import type { BatchPromoteAgreementCandidatesResponse } from '@rbx/client-content-licensing-api/v1';
import type { UnifiedGamesBulkOfferTerms } from '../components/UnifiedGamesBulkOfferReviewSheet';
import type { BulkOfferSubmissionItem } from '../hooks/useBulkOfferWorkflow';
import type { UnifiedMatchesOfferResult } from '../selection/types';
import mapBatchOfferResults from '../utils/mapBatchOfferResults';

type BatchPromote = (
  params: UnifiedGamesBulkOfferTerms & { candidateIds: string[] },
) => Promise<BatchPromoteAgreementCandidatesResponse>;

const submitGamesBatchOffers = async (
  items: readonly BulkOfferSubmissionItem[],
  terms: UnifiedGamesBulkOfferTerms,
  batchPromote: BatchPromote,
): Promise<readonly UnifiedMatchesOfferResult[]> => {
  const selections = items.map(({ selection }) => selection);
  const { results } = await batchPromote({
    candidateIds: selections.map(({ id }) => id),
    ...terms,
  });
  return mapBatchOfferResults(selections, results);
};

export default submitGamesBatchOffers;
