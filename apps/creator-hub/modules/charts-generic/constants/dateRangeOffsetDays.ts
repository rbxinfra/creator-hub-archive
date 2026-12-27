import { AnalyticsDateRangeType } from '@rbx/creator-analytics/core';
import { DATE_RANGE_OFFSET_DAYS } from '@rbx/creator-analytics/core';

const dateRangeOffsetDays: Record<AnalyticsDateRangeType, number> = {
  [AnalyticsDateRangeType.Last1Hour]: DATE_RANGE_OFFSET_DAYS.Last1Hour,
  [AnalyticsDateRangeType.Last1Day]: DATE_RANGE_OFFSET_DAYS.Last1Day,
  [AnalyticsDateRangeType.Last3Days]: DATE_RANGE_OFFSET_DAYS.Last3Days,
  [AnalyticsDateRangeType.Last7Days]: DATE_RANGE_OFFSET_DAYS.Last7Days,
  [AnalyticsDateRangeType.Last28Days]: DATE_RANGE_OFFSET_DAYS.Last28Days,
  [AnalyticsDateRangeType.Last56Days]: DATE_RANGE_OFFSET_DAYS.Last56Days,
  [AnalyticsDateRangeType.Last90Days]: DATE_RANGE_OFFSET_DAYS.Last90Days,
  [AnalyticsDateRangeType.Custom]: DATE_RANGE_OFFSET_DAYS.Custom,
};

export default dateRangeOffsetDays;
