import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';

/**
 * Whether either window of a comparison request is cumulative (None
 * granularity). A cumulative response is one aggregate point for its whole
 * window, so each window needs its own query: slicing a query over the combined
 * span would merge both periods into that point or drop it.
 */
const isCumulativeComparison = (
  granularity: RAQIV2MetricGranularity,
  comparison: { readonly granularity: RAQIV2MetricGranularity },
): boolean =>
  granularity === RAQIV2MetricGranularity.None ||
  comparison.granularity === RAQIV2MetricGranularity.None;

export default isCumulativeComparison;
