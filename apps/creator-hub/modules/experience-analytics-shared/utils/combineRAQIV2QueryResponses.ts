import {
  combineAnalyticsQueryResponses,
  type CoreAnalyticsQueryResponses,
} from '@rbx/creator-analytics/core';
import type { RAQIV2QueryResult } from '@modules/clients/analytics';
import type { RAQIV2PeriodSummary } from './makeRAQIV2Request';

export type RAQIV2QueryResponses = CoreAnalyticsQueryResponses;

const combineRAQIV2QueryResponses = (
  responses: RAQIV2QueryResponses,
): {
  response: RAQIV2QueryResult | null;
  comparisonResponse?: RAQIV2QueryResult;
  periodSummary?: RAQIV2PeriodSummary | null;
  comparisonPeriodSummary?: RAQIV2PeriodSummary | null;
} => combineAnalyticsQueryResponses(responses);

export default combineRAQIV2QueryResponses;
