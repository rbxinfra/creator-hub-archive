import { RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import {
  ExperimentMetricToRAQIV2Metric,
  ExperimentMetricToRAQIV2MetricV2,
} from '../../api/makeValidatedExperimentationAPI';
import { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import type { OrderedGoalMetric } from './experimentMetricConfiguration';
import { customMetricCalculationToRAQIV2Metric } from './experimentMetricConfiguration';

/**
 * A metric shown on the experiment results tab: either a built-in
 * {@link ExperimentMetric} or a creator-defined custom metric. Custom metrics
 * are queried through analytics-query-gateway keyed by their definition id
 * (the `ExperimentMetricKey` dimension value).
 */
export type ResultsMetric =
  | { type: 'builtIn'; metric: ExperimentMetric }
  | {
      type: 'custom';
      // The custom metric definition id, used only to build the stable key.
      key: string;
      // The `ExperimentMetricKey` dimension value used to query and break down
      // this metric's per-variant results — the definition id and immutable
      // version formatted as `id:version` (a bare id resolves to a missing
      // pinned definition and the gateway rejects the query).
      experimentMetricKey: string;
      // The creator-provided display name shown in the table/chart.
      name: string;
      // The RAQI metric queried for this custom metric's calculation.
      raqiMetric: TRAQIV2NumericUIMetric;
    };

// A stable string key for a results metric — used to key response Maps and the
// `metricsByKey` descriptor lookup. Built-ins are keyed by their enum value;
// custom metrics by their definition id.
export const resultsMetricKey = (metric: ResultsMetric): string =>
  metric.type === 'builtIn' ? `builtin:${metric.metric}` : `custom:${metric.key}`;

// The RAQI metric used to look up the number-formatting spec and display config
// (value type / isPositiveGood) for a results metric.
export const resultsMetricRaqiMetric = (metric: ResultsMetric): TRAQIV2NumericUIMetric =>
  metric.type === 'builtIn' ? ExperimentMetricToRAQIV2Metric[metric.metric] : metric.raqiMetric;

// Built-in metrics whose per-variant results (value + confidence interval) are
// queried from RAQI's `V2` experiment result metric, broken down by
// `MetricResultType`, regardless of the V2 metrics flag. The ads metrics have no
// counterpart in the results API (its `UniverseExperimentMetric` enum only
// covers the legacy built-ins), so RAQI is their only source of confidence
// intervals. Each V2 metric shares its display config with the
// `ExperimentMetricToRAQIV2Metric` entry used for formatting.
const RAQI_RESULTS_METRIC_BY_BUILT_IN: Partial<Record<ExperimentMetric, TRAQIV2NumericUIMetric>> = {
  [ExperimentMetric.AdsPublisherReportingArpu]: RAQIV2Metric.ExperimentMetricAdsArpuV2,
  [ExperimentMetric.AdsPublisherReportingVideo2DAdsPerDUV]:
    RAQIV2Metric.ExperimentMetricAdsFrequencyV2,
  [ExperimentMetric.AdsPublisherReportingVideo2DReachRatio]:
    RAQIV2Metric.ExperimentMetricAdsOptInRateV2,
  [ExperimentMetric.AdsPublisherReportingVideo2DImpressions]:
    RAQIV2Metric.ExperimentMetricAdsImpressionsV2,
  [ExperimentMetric.AdsPublisherReportingVideo2DRevenueRobux]:
    RAQIV2Metric.ExperimentMetricAdsEarningsV2,
};

// The V2 RAQI result metric queried for a built-in metric whose value and
// confidence interval both come from RAQI, or undefined when the confidence
// interval comes from the results API. With `useV2` (see
// `isExperimentMetricsV2Enabled`) every non-ads built-in is read from its V2
// metric. The ads metrics are not part of the V2 migration: they are always read
// from `RAQI_RESULTS_METRIC_BY_BUILT_IN`, with the flag on or off.
export const builtInRaqiResultsMetric = (
  metric: ExperimentMetric,
  useV2: boolean,
): TRAQIV2NumericUIMetric | undefined =>
  (useV2 ? ExperimentMetricToRAQIV2MetricV2[metric] : undefined) ??
  RAQI_RESULTS_METRIC_BY_BUILT_IN[metric];

// Whether a results metric's confidence interval is read from its RAQI response
// (`MetricResultType` breakdown) rather than the results API: every custom
// metric, plus the built-ins in {@link builtInRaqiResultsMetric}.
export const hasRaqiConfidenceInterval = (metric: ResultsMetric, useV2: boolean): boolean =>
  metric.type === 'custom' || builtInRaqiResultsMetric(metric.metric, useV2) !== undefined;

// The `ExperimentMetricKey` breakdown value to match a metric's RAQI rows on —
// only custom metrics are queried with that breakdown.
export const resultsMetricExperimentMetricKey = (metric: ResultsMetric): string | undefined =>
  metric.type === 'custom' ? metric.experimentMetricKey : undefined;

// The RAQI metric to *query* for a results metric. Display config and number
// formatting always use {@link resultsMetricRaqiMetric}; only the queried metric
// switches to the V2 experiment metric for non-ads built-ins when `useV2` is set.
// Custom and ads metrics have no V2 mapping, so they query the same metric either
// way.
export const resultsMetricQueryMetric = (
  metric: ResultsMetric,
  useV2: boolean,
): TRAQIV2NumericUIMetric =>
  (useV2 && metric.type === 'builtIn'
    ? ExperimentMetricToRAQIV2MetricV2[metric.metric]
    : undefined) ?? resultsMetricRaqiMetric(metric);

// The RAQI result metric to query a segment breakdown from, or undefined when the
// metric cannot be segmented. Segments are only shown on the V2 path, so this reads
// the V2 result metric of a built-in (or the ads result metric for ads built-ins), and
// the RAQI metric of a custom metric's calculation (queried by `ExperimentMetricKey`).
// Each of these also has a sample-size counterpart that supports the same segment
// dimensions (see `resultsMetricSampleSizeMetric`).
export const resultsMetricSegmentedQueryMetric = (
  metric: ResultsMetric,
): TRAQIV2NumericUIMetric | undefined =>
  metric.type === 'builtIn' ? builtInRaqiResultsMetric(metric.metric, true) : metric.raqiMetric;

// The localized display label for a results metric: the creator-provided name
// for custom metrics, and the metric catalog's localized name (from the
// analytics config) for built-ins. Used everywhere the metric is shown on the
// results tab — table rows, the chart title, and the chart's metric selector —
// so a metric reads the same label in every spot.
export const resultsMetricLabel = (
  metric: ResultsMetric,
  translate: TranslationKeyToFormattedText,
): string =>
  metric.type === 'custom'
    ? metric.name
    : translate(getAnalyticsMetricDisplayConfig(resultsMetricRaqiMetric(metric)).localizedName);

/**
 * Resolve an ordered goal/learning metric list (built-in + custom interleaved)
 * into {@link ResultsMetric}s. A custom entry's calculation always maps to a
 * result metric (the type guarantees it is resolved, not half-built); it is
 * skipped — with an analytics error so the gap is visible — only when it lacks
 * the `sourceDefinition` id needed to query it.
 *
 * The built-in `builtInFallback` list is used when `ordered` is missing OR
 * empty. Empty (not just undefined) matters: the write path omits
 * `learningMetrics` from the metricConfiguration, so a read yields an empty
 * ordered learning list while the legacy built-in list still holds the metrics.
 * This mirrors the read parser's per-list `configX.length > 0 ? config : legacy`
 * fallback so the results tab shows the same metrics as the review/details pages.
 */
export const toResultsMetrics = (
  ordered: OrderedGoalMetric[] | undefined,
  builtInFallback: readonly ExperimentMetric[],
): ResultsMetric[] => {
  if (!ordered || ordered.length === 0) {
    return builtInFallback.map((metric) => ({ type: 'builtIn', metric }));
  }

  return ordered.flatMap((entry): ResultsMetric[] => {
    if (entry.type === 'builtIn') {
      return [{ type: 'builtIn', metric: entry.metric }];
    }

    const { customMetric } = entry;
    const { sourceDefinition } = customMetric;
    if (sourceDefinition === undefined) {
      logAnalyticsError(
        `resultsMetric: custom metric "${customMetric.name}" is missing a source definition; skipping its results row`,
      );
      return [];
    }
    const raqiMetric = customMetricCalculationToRAQIV2Metric(customMetric.calculation);
    return [
      {
        type: 'custom',
        key: String(sourceDefinition.id),
        // The ExperimentMetricKey dimension expects `id:version`.
        experimentMetricKey: `${sourceDefinition.id}:${sourceDefinition.version}`,
        name: customMetric.name,
        raqiMetric,
      },
    ];
  });
};
