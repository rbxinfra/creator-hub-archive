import { sliceAnalyticsQueryResultByTimeRange } from '@rbx/creator-analytics/core';
import type { RAQIV2QueryResult } from '@modules/clients/analytics';

const sliceRAQIV2QueryResultByTimeRange = (
  result: RAQIV2QueryResult,
  startTime: Date,
  endTime: Date,
): RAQIV2QueryResult => sliceAnalyticsQueryResultByTimeRange(result, startTime, endTime);

export default sliceRAQIV2QueryResultByTimeRange;
