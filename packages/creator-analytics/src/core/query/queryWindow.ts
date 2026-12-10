import type { AnalyticsGranularity } from '../types/protocol';
import type { CoreComparisonRangeTimeSpec } from '../utils/comparisonRange';
import { PRESET_DATE_RANGE_DURATION_MS } from '../utils/dateRange';
import { snapToLatestEndTime, snapToLatestStartTime } from '../utils/snapTimestep';

/** Duration-bucket presets end at the last landed day. Never shift explicit custom bounds. */
export const buildSnappedTimeSpec = <T extends CoreComparisonRangeTimeSpec>(
  given: T,
  snapGranularity: AnalyticsGranularity,
  latestAvailableTime?: Date,
): T => {
  let { startTime, endTime } = given;
  const duration = PRESET_DATE_RANGE_DURATION_MS[given.rangeType];
  if (latestAvailableTime && duration !== undefined && latestAvailableTime < endTime) {
    endTime = latestAvailableTime;
    startTime = new Date(endTime.getTime() - duration);
  }
  // Keep the original range type: short presets are half-open, unlike inclusive calendar days.
  return {
    ...given,
    startTime: snapToLatestStartTime(startTime, snapGranularity),
    endTime: snapToLatestEndTime(endTime, snapGranularity),
  };
};
