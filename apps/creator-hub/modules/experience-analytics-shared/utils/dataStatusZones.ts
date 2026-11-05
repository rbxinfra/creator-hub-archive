import { SeriesDataTypes } from '@rbx/analytics-ui';
import { AnalyticsDataStatus } from '@modules/clients/analytics';

/** A run of consecutive points that share a status other than valid. */
export type DataStatusZone<TTime extends number = number> = {
  start: TTime;
  end: TTime;
  status: AnalyticsDataStatus;
};

/**
 * Normalizes the data status to a consistent value.
 * Valid, Invalid, undefined, and null are all treated as Valid (the default).
 */
export const normalizeDataStatus = (
  status: AnalyticsDataStatus | undefined | null,
): AnalyticsDataStatus =>
  status === AnalyticsDataStatus.Valid ||
  status === AnalyticsDataStatus.Invalid ||
  status === undefined ||
  status === null
    ? AnalyticsDataStatus.Valid
    : status;

/**
 * Groups points, in time order, into runs of the same status, and keeps the runs that aren't
 * valid. Charts style each run, for example dashed for statistical noise.
 */
export const buildDataStatusZones = <TTime extends number>(
  points: ReadonlyArray<readonly [TTime, AnalyticsDataStatus | undefined | null]>,
): Array<DataStatusZone<TTime>> => {
  const zones: Array<DataStatusZone<TTime>> = [];
  for (const [time, givenStatus] of points) {
    const status = normalizeDataStatus(givenStatus);
    const currentZone = zones.at(-1);
    if (currentZone?.status === status) {
      // zone continues, update end time
      currentZone.end = time;
    } else {
      zones.push({ start: time, end: time, status });
    }
  }
  return zones.filter((zone) => zone.status !== AnalyticsDataStatus.Valid);
};

// Convert DataStatus to chart data types for zones
export const convertDataStatusToChartType = (status: AnalyticsDataStatus): SeriesDataTypes => {
  switch (status) {
    case AnalyticsDataStatus.Valid:
    case AnalyticsDataStatus.Invalid:
      return SeriesDataTypes.Normal;
    case AnalyticsDataStatus.Projected:
    case AnalyticsDataStatus.InProgress:
    case AnalyticsDataStatus.NotMeaningful:
      return SeriesDataTypes.Projection;
    case AnalyticsDataStatus.Incomplete:
      return SeriesDataTypes.Incomplete;
    // A result whose test couldn't run on too few samples reads like one that found nothing.
    case AnalyticsDataStatus.NotStatisticallySignificant:
    case AnalyticsDataStatus.InsufficientSampleSize: {
      return SeriesDataTypes.Noise;
    }
    default: {
      const exhaustiveCheck: never = status;
      throw new Error(
        `Unhandled AnalyticsDataStatus in convertDataStatusToChartType: ${String(exhaustiveCheck)}`,
      );
    }
  }
};
