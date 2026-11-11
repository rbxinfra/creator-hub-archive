import type { ChartZones } from '@rbx/analytics-ui';
import { SeriesDataTypes } from '@rbx/analytics-ui';
import { RAQIV2Dimension, RAQIV2MetricResultType } from '@rbx/creator-hub-analytics-config';
import type { RAQIV2MetricValue } from '@modules/clients/analytics';
import { AnalyticsDataStatus } from '@modules/clients/analytics';
import {
  convertDataStatusToChartType,
  normalizeDataStatus,
} from '@modules/experience-analytics-shared/utils/dataStatusZones';

export type LiftPoint = {
  // Epoch ms of the results date. IXP results are cumulative from the start of the experiment.
  time: number;
  // The treatment's lift over the control: the difference divided by the absolute control mean.
  lift: number;
  // The lift's confidence interval, on the same relative scale, when CAaaS returned one.
  ciLower: number | null;
  ciUpper: number | null;
  status: AnalyticsDataStatus;
};

export type VariantLiftSeries = {
  variantLabel: string;
  points: LiftPoint[];
};

export type LiftSignificance = 'significant' | 'notSignificant' | 'insufficientSampleSize';

/** How a lift point reads: significant, not significant, or too few samples to test. */
export const getLiftSignificance = (status: AnalyticsDataStatus): LiftSignificance => {
  const normalized = normalizeDataStatus(status);
  switch (normalized) {
    case AnalyticsDataStatus.Valid:
    case AnalyticsDataStatus.Invalid:
      return 'significant';
    case AnalyticsDataStatus.InsufficientSampleSize:
      return 'insufficientSampleSize';
    // A lift point only carries a statistical status. Read anything else as not significant.
    case AnalyticsDataStatus.NotStatisticallySignificant:
    case AnalyticsDataStatus.Projected:
    case AnalyticsDataStatus.InProgress:
    case AnalyticsDataStatus.Incomplete:
    case AnalyticsDataStatus.NotMeaningful:
      return 'notSignificant';
    default: {
      const exhaustiveCheck: never = normalized;
      throw new Error(
        `Unhandled AnalyticsDataStatus in getLiftSignificance: ${String(exhaustiveCheck)}`,
      );
    }
  }
};

const valuesByTime = (value: RAQIV2MetricValue | undefined) =>
  new Map(
    (value?.dataPoints ?? []).flatMap(({ time, value: pointValue, status }) => {
      const timestamp = time === undefined ? NaN : Date.parse(time);
      return Number.isFinite(timestamp) && pointValue != null && Number.isFinite(pointValue)
        ? [[timestamp, { value: pointValue, status: normalizeDataStatus(status) }] as const]
        : [];
    }),
  );

/**
 * Turns a `OneDay` lift metric response, broken down by `ExperimentVariant` and `MetricResultType`,
 * into each treatment's lift over time, in `variantLabels` order. The lift metric has no control
 * rows, so the control is left out. Treatments without rows are left out too.
 *
 * `experimentMetricKey` is the `ExperimentMetricKey` breakdown value of a custom metric, and
 * undefined for metrics queried without that breakdown.
 */
export const getLiftTimeSeries = (
  values: ReadonlyArray<RAQIV2MetricValue> | undefined,
  experimentMetricKey: string | undefined,
  variantLabels: readonly string[],
): VariantLiftSeries[] => {
  const rows = new Map<string, RAQIV2MetricValue>();
  for (const value of values ?? []) {
    const dimensions = new Map(value.breakdownValue?.map((b) => [b.dimension, b.value]));
    if (
      experimentMetricKey !== undefined &&
      dimensions.get(RAQIV2Dimension.ExperimentMetricKey) !== experimentMetricKey
    ) {
      continue;
    }
    const variant = dimensions.get(RAQIV2Dimension.ExperimentVariant);
    const resultType = dimensions.get(RAQIV2Dimension.MetricResultType);
    if (variant !== undefined && resultType !== undefined) {
      rows.set(`${variant}|${resultType}`, value);
    }
  }

  return variantLabels.flatMap((variantLabel) => {
    const means = valuesByTime(rows.get(`${variantLabel}|${RAQIV2MetricResultType.Mean}`));
    if (!means.size) {
      return [];
    }
    const lowers = valuesByTime(rows.get(`${variantLabel}|${RAQIV2MetricResultType.CILower}`));
    const uppers = valuesByTime(rows.get(`${variantLabel}|${RAQIV2MetricResultType.CIUpper}`));
    const points = [...means.entries()]
      .sort(([a], [b]) => a - b)
      .map(([time, { value, status }]) => ({
        time,
        lift: value,
        ciLower: lowers.get(time)?.value ?? null,
        ciUpper: uppers.get(time)?.value ?? null,
        // The bounds carry the mean's status, so the mean's is the point's.
        status,
      }));
    return [{ variantLabel, points }];
  });
};

/** A treatment's lift as a line, dashed where it isn't statistically significant. */
export const liftSeriesDataPoints = ({ points }: VariantLiftSeries): Array<[number, number]> =>
  points.map(({ time, lift }) => [time, lift]);

export const liftSeriesZones = ({ points }: VariantLiftSeries): ChartZones => {
  const zones: Array<{ start: number; end: number; type: SeriesDataTypes }> = [];
  for (const { time, status } of points) {
    const type = convertDataStatusToChartType(normalizeDataStatus(status));
    const currentZone = zones.at(-1);
    // Group by how a day draws, not its raw status, so back-to-back not significant and too small
    // to test days make one zone. LineChart widens each zone to its neighboring points, so two
    // adjacent zones would overlap and leave part of the dashed line solid.
    if (currentZone?.type === type) {
      currentZone.end = time;
    } else {
      zones.push({ start: time, end: time, type });
    }
  }
  return zones.filter(({ type }) => type !== SeriesDataTypes.Normal);
};

/** The treatment's confidence band, from the days that have both bounds. */
export const liftSeriesBand = ({ points }: VariantLiftSeries) => {
  const withBounds = points.filter(
    (point): point is LiftPoint & { ciLower: number; ciUpper: number } =>
      point.ciLower !== null && point.ciUpper !== null,
  );
  return {
    bottomDataPoints: withBounds.map(({ time, ciLower }): [number, number] => [time, ciLower]),
    topDataPoints: withBounds.map(({ time, ciUpper }): [number, number] => [time, ciUpper]),
  };
};

/** The point at a time, for tooltips. */
export const liftPointAt = ({ points }: VariantLiftSeries, time: number): LiftPoint | undefined =>
  points.find((point) => point.time === time);
