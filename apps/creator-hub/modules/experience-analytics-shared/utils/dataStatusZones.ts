import type { SeriesDataTypes } from '@rbx/analytics-ui';
import {
  buildCoreDataStatusZones,
  convertCoreDataStatusToChartSeriesType,
  normalizeCoreDataStatus,
  type CoreDataStatusZone,
} from '@rbx/creator-analytics/core';
import type { AnalyticsDataStatus } from '@modules/clients/analytics';

/** A run of consecutive points that share a status other than valid. */
export type DataStatusZone<TTime extends number = number> = CoreDataStatusZone<TTime>;

/**
 * Normalizes the data status to a consistent value.
 * Valid, Invalid, undefined, and null are all treated as Valid (the default).
 */
export const normalizeDataStatus = (
  status: AnalyticsDataStatus | undefined | null,
): AnalyticsDataStatus => normalizeCoreDataStatus(status);

/**
 * Groups points, in time order, into runs of the same status, and keeps the runs that aren't
 * valid. Charts style each run, for example dashed for statistical noise.
 */
export const buildDataStatusZones = <TTime extends number>(
  points: ReadonlyArray<readonly [TTime, AnalyticsDataStatus | undefined | null]>,
): Array<DataStatusZone<TTime>> => buildCoreDataStatusZones(points);

// Convert DataStatus to chart data types for zones
export const convertDataStatusToChartType = (status: AnalyticsDataStatus): SeriesDataTypes =>
  convertCoreDataStatusToChartSeriesType(status);
