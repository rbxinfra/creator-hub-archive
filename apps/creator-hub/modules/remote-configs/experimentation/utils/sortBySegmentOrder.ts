import type { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { makeBreakdownOrderingComparator } from '@modules/experience-analytics-shared/utils/breakdownValueOrdering';

/**
 * Sorts segments into the order the config gives their dimension (`breakdownOrdering`), such as
 * engagement level from "Inactive" up to "High". It ranks the raw segment value, not the label
 * shown, so the order is the same in every language, and the same as the other analytics tables.
 * A value the config doesn't list goes after the ones it does, in the order it came in.
 *
 * A dimension ordered by sum, or left unsorted, has no value order to read here: those keep
 * their order. The experiment's segmentation dimensions all have a complete order.
 */
export const sortBySegmentOrder = <T extends { segmentValue: string }>(
  segments: readonly T[],
  dimension: RAQIV2Dimension,
): T[] => {
  const items = segments.map((segment) => ({
    segment,
    isTotalSeries: false,
    breakdownValues: [{ dimension, value: segment.segmentValue }],
  }));
  const compare = makeBreakdownOrderingComparator({
    items,
    dimensions: [dimension],
    // Only a dimension ordered by sum asks for this, and an equal sum keeps its order.
    getAggregateValue: () => 0,
  });
  return items.sort(compare).map(({ segment }) => segment);
};
