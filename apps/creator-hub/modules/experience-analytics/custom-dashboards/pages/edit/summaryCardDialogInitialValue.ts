import type { TChartConfiguratorMetrics } from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import {
  filterBarDimensionToQueryKey,
  type UIFilterDimension,
} from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsPageControlBar/filterUtils';
import { SummaryCardTitleSource, type SummaryCardTileConfig } from '../../types';
import {
  mergeMetricVariantIntoFilters,
  normalizeSummaryCardEditorAggregation,
  selectionsToMetricVariant,
} from '../chartEditor/chartTileDraft';

function isUIFilterDimension(dimension: string): dimension is UIFilterDimension {
  return dimension in filterBarDimensionToQueryKey;
}

/**
 * Seeds the summary card dialog from a saved card. The metric is cleared when it isn't in
 * `allowedMetrics`, so pass the card's own allowed metrics to keep a metric that's no longer
 * offered for new cards.
 */
export function getSummaryCardDialogInitialValue(
  summaryCard: SummaryCardTileConfig,
  allowedMetrics: readonly TChartConfiguratorMetrics[],
) {
  const metricKey = summaryCard.metric.metricKey;
  const metric = metricKey && allowedMetrics.includes(metricKey) ? metricKey : null;
  const persistedVariant = selectionsToMetricVariant(summaryCard.metric.variantSelections);
  const filters = mergeMetricVariantIntoFilters(
    summaryCard.filters.flatMap((filter) => {
      if (!isUIFilterDimension(filter.dimension)) {
        return [];
      }
      return [
        {
          dimension: filter.dimension,
          values: [...filter.values],
        },
      ];
    }),
    persistedVariant,
  );
  return {
    title: summaryCard.title,
    titleSource:
      summaryCard.titleSource ??
      (summaryCard.title ? SummaryCardTitleSource.Custom : SummaryCardTitleSource.Auto),
    metric,
    aggregation: normalizeSummaryCardEditorAggregation(summaryCard.aggregation),
    filters,
  };
}
