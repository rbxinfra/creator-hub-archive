import { getConfiguredIncompleteDataStatusLegend } from '@rbx/creator-analytics/configured';
import type { ResolvedIncompleteDataStatusLegend } from '@modules/charts-generic/charts/TimeSeriesRangeAnnotationLegend';
import { getUIMetricsFromMetricLike, type MetricLike } from '../types/ComputedMetric';
import { descriptorToTranslationKey } from './descriptorToTranslationKey';

/**
 * Legend labels for an incomplete zone and the solid series beside it.
 * Source metrics that disagree, or that omit `dataStatusLegend`, use
 * Complete and Incomplete.
 */
const getIncompleteDataStatusLegend = (metric: MetricLike): ResolvedIncompleteDataStatusLegend => {
  const configured = getConfiguredIncompleteDataStatusLegend(getUIMetricsFromMetricLike(metric));
  return {
    complete: descriptorToTranslationKey(configured.complete),
    incomplete: descriptorToTranslationKey(configured.incomplete),
  };
};

export default getIncompleteDataStatusLegend;
