import {
  RAQIV2Metric,
  RAQIV2UIMetric,
  configuredPrecomputedL7Metrics,
  configuredReverseL7SmoothingMetricMap,
  getConfiguredBaseMetricFromL7,
  getConfiguredBenchmarkVariantByDatasetKey,
  getConfiguredPrecomputedL7MetricFromBase,
  isConfiguredPrecomputedL7Metric,
  type TRAQIV2UIMetricFanoutDimensionValues,
} from '@rbx/creator-analytics/configured';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import type { TRAQIV2NumericUIMetric } from '../constants/AnalyticsMetricDisplayConfig';
import {
  isComputedMetric,
  type AtomicMetricLike,
  type ComputedMetric,
  type ComputedMetricSource,
  type MetricLike,
} from '../types/ComputedMetric';
import { hasPseudoDimensionValues } from '../utils/extractPseudoDimensionsFromFilters';

export const isPrecomputedL7Metric = isConfiguredPrecomputedL7Metric;
export const reverseL7SmoothingMetricMap = configuredReverseL7SmoothingMetricMap;
export const precomputedL7Metrics = configuredPrecomputedL7Metrics;
export const getBenchmarkVariantByDatasetKey = getConfiguredBenchmarkVariantByDatasetKey;
export const getBaseMetricFromL7 = getConfiguredBaseMetricFromL7;
export const getPrecomputedL7MetricFromBase = getConfiguredPrecomputedL7MetricFromBase;

type L7SmoothingComputedMetricSourceOptions = {
  customEventName?: string;
  pseudoDimensionValues?: TRAQIV2UIMetricFanoutDimensionValues;
};

const buildAtomicMetricLike = (
  metric: TRAQIV2NumericUIMetric,
  options: L7SmoothingComputedMetricSourceOptions | undefined,
): AtomicMetricLike => {
  if (metric !== RAQIV2UIMetric.CustomEventsV2 || !options?.customEventName) {
    return metric;
  }
  return {
    metric,
    customEventName: options.customEventName,
    ...(options.pseudoDimensionValues?.aggregationType
      ? { aggregationType: options.pseudoDimensionValues.aggregationType }
      : {}),
  };
};

const buildL7SmoothingComputedMetricSource = (
  metric: TRAQIV2NumericUIMetric,
  options: L7SmoothingComputedMetricSourceOptions | undefined,
): ComputedMetricSource => {
  const source: ComputedMetricSource = {
    key: 'A',
    metric: buildAtomicMetricLike(metric, options),
  };

  if (options?.pseudoDimensionValues && hasPseudoDimensionValues(options.pseudoDimensionValues)) {
    source.pseudoDimensionValues = options.pseudoDimensionValues;
  }

  return source;
};

/**
 * Wraps a single metric in a minimal {@link ComputedMetric} whose only
 * operation is a 7-day rolling average via ACE.
 *
 * Source identity and fanout selections are explicit source options so
 * downstream DAG construction can resolve the source to the correct event
 * and underlying API metric.
 */
export const buildL7SmoothingComputedMetric = (
  metric: TRAQIV2NumericUIMetric,
  options: L7SmoothingComputedMetricSourceOptions | undefined,
): ComputedMetric => ({
  sources: [buildL7SmoothingComputedMetricSource(metric, options)],
  formula: 'A',
  l7Smoothing: true,
});

/**
 * Given a base metric and whether L7 smoothing is active, returns either
 * the base metric (when smoothing is disabled) or a synthetic
 * {@link ComputedMetric} that applies a 7-day rolling average via ACE.
 *
 * Source options are forwarded onto the ComputedMetric source so downstream
 * DAG construction can resolve the source to the correct event and
 * underlying API metric.
 */
export const getMetricForL7Smoothing = (
  metric: TRAQIV2NumericUIMetric,
  isSmoothingEnabled: boolean,
  options: L7SmoothingComputedMetricSourceOptions | undefined,
): MetricLike => {
  if (!isSmoothingEnabled) {
    return buildAtomicMetricLike(metric, options);
  }
  return buildL7SmoothingComputedMetric(metric, options);
};

/**
 * A computed metric whose formula is a passthrough of a single source
 * (`{ sources: [{ key: K, metric }], formula: K }`). An identity formula
 * has no user-authored expression that could fail — execution failures are
 * upstream-query-only — so error classification renders the generic
 * "request failed" copy rather than the computed-metric "Unable to compute
 * this formula …" copy. This covers both pure L7 smoothing (single-source
 * identity + `l7Smoothing`, see {@link isPureL7SmoothingComputedMetric})
 * and the plain toggle-ON seed (single-source identity without
 * `l7Smoothing`). A user-authored formula with L7 smoothing enabled
 * (e.g. `formula: 'A / B', l7Smoothing: true`) does NOT match — those
 * still evaluate the formula in the DAG and can fail on the formula
 * itself.
 */
export const isIdentityFormulaComputedMetric = (metric: ComputedMetric): boolean => {
  if (metric.sources.length !== 1) {
    return false;
  }
  return metric.formula.trim() === metric.sources[0].key;
};

/**
 * A "pure L7 smoothing" ComputedMetric is a single-source identity formula
 * (`{ sources: [{ key: K, metric }], formula: K, l7Smoothing: true }`)
 * produced by {@link buildL7SmoothingComputedMetric}. Its output is unitarily
 * the rolling average of one underlying metric, so it should render with that
 * metric's units and formatting (Robux icon, percentage scaling, decimal
 * precision, suffix, etc.) rather than the neutral computed-metric fallback
 * used for arbitrary equations. Delegates to
 * {@link isIdentityFormulaComputedMetric} for the structural check.
 */
export const isPureL7SmoothingComputedMetric = (metric: ComputedMetric): boolean =>
  Boolean(metric.l7Smoothing) && isIdentityFormulaComputedMetric(metric);

/**
 * A computed metric with a user-authored expression, i.e. anything but a
 * single-source passthrough (see {@link isIdentityFormulaComputedMetric}).
 * Its result can be missing where its sources are not (e.g. `100 / A` with
 * `A = 0`), so charts break the line there instead of bridging or zero-filling.
 */
export const isFormulaComputedMetric = (metric: MetricLike): boolean =>
  isComputedMetric(metric) && !isIdentityFormulaComputedMetric(metric);

/**
 * Returns the base metric whose period summary can stand in for the Average
 * of a pure L7-smoothed chart, or `undefined` when the chart has none.
 *
 * The Average of a smoothed chart should describe the selected range, not
 * the mean of overlapping 7-day windows, so callers query the base metric
 * over the visible range without the rolling lookback. Only a plain numeric
 * metric without a source filter or fanout selection qualifies: those carry
 * identity the period-summary request does not model.
 */
export const getPeriodSummaryBaseMetricForL7 = (
  metric: ComputedMetric,
): RAQIV2Metric | undefined => {
  if (!isPureL7SmoothingComputedMetric(metric)) {
    return undefined;
  }
  const [source] = metric.sources;
  if (
    typeof source.metric !== 'string' ||
    (source.filters?.length ?? 0) > 0 ||
    (source.pseudoDimensionValues && hasPseudoDimensionValues(source.pseudoDimensionValues))
  ) {
    return undefined;
  }
  return isValidEnumValue(RAQIV2Metric, source.metric) ? source.metric : undefined;
};
