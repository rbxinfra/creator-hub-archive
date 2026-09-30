import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import getAnalyticsMetricDisplayConfig, {
  isNumericUIMetric,
} from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { ExperimentMetricToRAQIV2Metric } from '../../api/makeValidatedExperimentationAPI';
import type { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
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
 * into {@link ResultsMetric}s. Custom entries are skipped — with an analytics
 * error so the gap is visible — when their calculation has no backing RAQI
 * metric yet, or when they lack the `sourceDefinition` id needed to query them.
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
    const raqiMetric = customMetricCalculationToRAQIV2Metric(customMetric.calculation);
    const { sourceDefinition } = customMetric;
    if (raqiMetric === undefined || !isNumericUIMetric(raqiMetric)) {
      logAnalyticsError(
        `resultsMetric: custom metric "${customMetric.name}" has no queryable RAQI metric for calculation "${String(customMetric.calculation)}"; skipping its results row`,
      );
      return [];
    }
    if (sourceDefinition === undefined) {
      logAnalyticsError(
        `resultsMetric: custom metric "${customMetric.name}" is missing a source definition; skipping its results row`,
      );
      return [];
    }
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
