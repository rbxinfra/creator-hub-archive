import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { TargetingCriteria } from '@modules/clients/analytics/universeExperimentation';
import { ExperimentSegmentationDimensionByValue } from '../constants/experimentSegmentation';

/**
 * Targeting names some dimensions differently from the breakdown, though they split the players
 * the same way. Targeting new or returning players uses `UserSegmentationReturnStatus`, and the
 * breakdown has the same New and Returning values under `IsNewUser`.
 */
const SegmentationDimensionByTargetedDimension = new Map<string, RAQIV2Dimension>([
  [RAQIV2Dimension.UserSegmentationReturnStatus, RAQIV2Dimension.IsNewUser],
]);

/**
 * The segmentation dimensions an experiment already targets, such as the payer status of a
 * targeted payer segment. Every player in the experiment is in that segment, so breaking its results
 * down by that dimension would have a single segment. A dimension the experiment targets with
 * either operator counts, as the targeting narrows it either way.
 */
export const getTargetedSegmentationDimensions = (
  targetingCriteria?: TargetingCriteria,
): ReadonlySet<RAQIV2Dimension> => {
  const targetedDimensions = new Set<RAQIV2Dimension>();
  (targetingCriteria?.rule?.tokens ?? []).forEach((token) => {
    const attributeReference = token.operand?.attributeReference;
    if (attributeReference === undefined) {
      return;
    }
    const dimension =
      SegmentationDimensionByTargetedDimension.get(attributeReference) ??
      ExperimentSegmentationDimensionByValue.get(attributeReference);
    if (dimension !== undefined) {
      targetedDimensions.add(dimension);
    }
  });
  return targetedDimensions;
};
