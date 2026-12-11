import { DATE_RANGE_OFFSET_DAYS } from '@rbx/creator-analytics/core';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';

const dateRangeOffsetDays: Record<RAQIV2DateRangeType, number> = {
  [RAQIV2DateRangeType.Last1Hour]: DATE_RANGE_OFFSET_DAYS.Last1Hour,
  [RAQIV2DateRangeType.Last1Day]: DATE_RANGE_OFFSET_DAYS.Last1Day,
  [RAQIV2DateRangeType.Last3Days]: DATE_RANGE_OFFSET_DAYS.Last3Days,
  [RAQIV2DateRangeType.Last7Days]: DATE_RANGE_OFFSET_DAYS.Last7Days,
  [RAQIV2DateRangeType.Last28Days]: DATE_RANGE_OFFSET_DAYS.Last28Days,
  [RAQIV2DateRangeType.Last56Days]: DATE_RANGE_OFFSET_DAYS.Last56Days,
  [RAQIV2DateRangeType.Last90Days]: DATE_RANGE_OFFSET_DAYS.Last90Days,
  [RAQIV2DateRangeType.Custom]: DATE_RANGE_OFFSET_DAYS.Custom,
};

export default dateRangeOffsetDays;
