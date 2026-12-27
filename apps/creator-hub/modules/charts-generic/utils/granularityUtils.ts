import { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import {
  AnalyticsGranularity,
  getComparisonWindowGranularity as coreGetComparisonWindowGranularity,
  millisecondsInInterval as coreMillisecondsInInterval,
  shouldAlignComparisonSeriesEndWithMainSeriesStart as coreShouldAlignComparisonEnd,
} from '@rbx/creator-analytics/core';

const toRAQIV2Granularity = (granularity: AnalyticsGranularity): RAQIV2MetricGranularity => {
  switch (granularity) {
    case AnalyticsGranularity.OneMinute:
      return RAQIV2MetricGranularity.OneMinute;
    case AnalyticsGranularity.HalfHour:
      return RAQIV2MetricGranularity.HalfHour;
    case AnalyticsGranularity.OneHour:
      return RAQIV2MetricGranularity.OneHour;
    case AnalyticsGranularity.OneDay:
      return RAQIV2MetricGranularity.OneDay;
    case AnalyticsGranularity.OneWeek:
      return RAQIV2MetricGranularity.OneWeek;
    case AnalyticsGranularity.OneMonth:
      return RAQIV2MetricGranularity.OneMonth;
    case AnalyticsGranularity.None:
      return RAQIV2MetricGranularity.None;
    default: {
      const exhaustiveCheck: never = granularity;
      throw new Error(`Unhandled metric granularity: ${String(exhaustiveCheck)}`);
    }
  }
};

export const millisecondsInInterval = (granularity: AnalyticsGranularity): number =>
  coreMillisecondsInInterval(granularity);

export const getComparisonWindowGranularity = (
  granularity: AnalyticsGranularity,
  timeSpec: Parameters<typeof coreGetComparisonWindowGranularity>[1],
): RAQIV2MetricGranularity =>
  toRAQIV2Granularity(coreGetComparisonWindowGranularity(granularity, timeSpec));

export const shouldAlignComparisonSeriesEndWithMainSeriesStart = (
  granularity: AnalyticsGranularity,
): boolean => coreShouldAlignComparisonEnd(granularity);
