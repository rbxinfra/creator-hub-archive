import { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';

export type SeriesIntervalMeaning = RAQIV2MetricGranularity;

export const DailyTimeSeriesAlignedToUTCMidnight = RAQIV2MetricGranularity.OneDay;

export {
  millisecondsInInterval,
  shouldAlignComparisonSeriesEndWithMainSeriesStart,
} from '../utils/granularityUtils';
