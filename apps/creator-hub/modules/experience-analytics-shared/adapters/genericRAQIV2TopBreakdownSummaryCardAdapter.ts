import { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import type { NumericChartSummaryItemSpec } from '@modules/charts-generic/charts/ChartSummaryItem';
import { filterNumericChartSummaryItemSpecs } from '@modules/charts-generic/charts/ChartSummaryItem';
import type { RAQIV2CompoundSingleMetricSummaryType } from '../enums/RAQIV2SummaryType';
import { RAQIV2SummaryType } from '../enums/RAQIV2SummaryType';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import type { RAQIV2TranslationDependencies } from '../types/RAQIV2DimensionRenderer';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import combineRAQIV2QueryResponses from '../utils/combineRAQIV2QueryResponses';
import { ingestAllRaqiV2Series } from './genericRAQIV2ChartAdapter';
import { summarizeSeriesInfo } from './genericRAQIV2ChartSummaryAdapter';

type GenericRAQIV2TopBreakdownSummaryCardAdapterProps = {
  responses: RAQIV2QueryResponses;
  spec: RAQIV2ChartSpec;
  summaryType: RAQIV2CompoundSingleMetricSummaryType;
  translationDependencies: RAQIV2TranslationDependencies;
  granularity: RAQIV2MetricGranularity;
  /**
   * Which per-step value to keep. `max` is the biggest drop (highest churn).
   * `min` is the total conversion (lowest overall completion).
   */
  extreme?: 'min' | 'max';
};

const genericRAQIV2TopBreakdownSummaryCardAdapter = ({
  responses,
  spec,
  summaryType,
  translationDependencies,
  granularity,
  extreme = 'max',
}: GenericRAQIV2TopBreakdownSummaryCardAdapterProps): {
  summary: NumericChartSummaryItemSpec | null;
} => {
  if (
    summaryType.type === RAQIV2SummaryType.Average &&
    spec.granularity === RAQIV2MetricGranularity.None
  ) {
    throw new Error('Currently cannot process average summary for non-time series data');
  }

  if (!spec.breakdown?.length) {
    throw new Error('Top breakdown summary requires a breakdown');
  }

  const { response } = combineRAQIV2QueryResponses(responses);

  // Drop breakdown series with no finite data point before ingestion. Ingestion
  // zero-pads empty series and summarizing coerces null points to 0, which would
  // fabricate a 0 that always wins a `min`. This mirrors SQL MIN/MAX ignoring NULLs
  // while keeping genuine 0 values.
  const filteredResponse = response?.values
    ? {
        ...response,
        values: response.values.filter((metricValue) =>
          metricValue.dataPoints?.some(
            (dataPoint) => typeof dataPoint.value === 'number' && Number.isFinite(dataPoint.value),
          ),
        ),
      }
    : response;

  const { series } = ingestAllRaqiV2Series({
    response: filteredResponse,
    translationDependencies,
    granularity,
    spec,
  });

  const summary = filterNumericChartSummaryItemSpecs(
    summarizeSeriesInfo(
      series,
      spec,
      {
        totalSummaryTypes: [],
        perBreakdownSummaryTypes: [summaryType],
        aggregatedBreakdownSummaryTypes: [],
      },
      translationDependencies,
      null,
    ),
  );

  const finiteSummary = summary.filter((item) => Number.isFinite(item.value));
  if (!finiteSummary.length) {
    return { summary: null };
  }

  const topSummary = finiteSummary.reduce((prev, current) => {
    if (!prev) {
      return current;
    }
    const prevWins = extreme === 'min' ? prev.value < current.value : prev.value > current.value;
    return prevWins ? prev : current;
  });
  return { summary: topSummary };
};

export default genericRAQIV2TopBreakdownSummaryCardAdapter;
