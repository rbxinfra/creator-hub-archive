import { RAQIV2Dimension, RAQIV2MetricResultType } from '@rbx/creator-hub-analytics-config';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';

/**
 * A variant's relative confidence interval (vs the baseline) from a RAQI results
 * response broken down by `ExperimentVariant` + `MetricResultType`.
 *
 * `experimentMetricKey` is the `ExperimentMetricKey` breakdown value for custom
 * metrics (the `id:version` pin); pass `undefined` for metrics queried without
 * that breakdown (e.g. the ads `ExperimentMetricAds*V2` result metrics).
 */
export const getRaqiConfidenceInterval = (
  response: RAQIV2QueryResponses | null | undefined,
  experimentMetricKey: string | undefined,
  variantLabel: string,
  baselineLabel: string,
): [number, number] | undefined => {
  const getPoint = (label: string, resultType: RAQIV2MetricResultType) =>
    response?.response?.values?.find(({ breakdownValue }) => {
      const dimensions = new Map(breakdownValue?.map(({ dimension, value }) => [dimension, value]));
      return (
        (experimentMetricKey === undefined ||
          dimensions.get(RAQIV2Dimension.ExperimentMetricKey) === experimentMetricKey) &&
        dimensions.get(RAQIV2Dimension.ExperimentVariant) === label &&
        dimensions.get(RAQIV2Dimension.MetricResultType) === resultType
      );
    })?.dataPoints?.[0];

  const baseline = getPoint(baselineLabel, RAQIV2MetricResultType.Mean);
  const treatment = getPoint(variantLabel, RAQIV2MetricResultType.Mean);
  const lower = getPoint(variantLabel, RAQIV2MetricResultType.CILower);
  const upper = getPoint(variantLabel, RAQIV2MetricResultType.CIUpper);
  if (
    baseline?.value == null ||
    baseline.value === 0 ||
    lower?.value == null ||
    upper?.value == null ||
    lower.value > upper.value
  ) {
    return undefined;
  }

  // CES selects the latest point per series, which may be older for missing CI data.
  const time = baseline.time === undefined ? NaN : Date.parse(baseline.time);
  if (
    !Number.isFinite(time) ||
    ![baseline, treatment, lower, upper].every(
      (point) =>
        point?.value != null &&
        Number.isFinite(point.value) &&
        point.time !== undefined &&
        Date.parse(point.time) === time,
    )
  ) {
    return undefined;
  }

  // RAQI bounds are absolute; the dialog and lift chips use signed relative changes.
  const denominator = Math.abs(baseline.value);
  return [
    (lower.value - baseline.value) / denominator,
    (upper.value - baseline.value) / denominator,
  ];
};
