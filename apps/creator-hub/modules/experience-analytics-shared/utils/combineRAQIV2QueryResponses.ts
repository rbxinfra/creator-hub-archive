import type { RAQIV2QueryResult } from '@modules/clients/analytics';
import type { RAQIV2PeriodSummary } from './makeRAQIV2Request';

export type RAQIV2QueryResponses = {
  response: RAQIV2QueryResult | null;
  comparisonResponse?: RAQIV2QueryResult;
  totalSeriesResponse?: RAQIV2QueryResult;
  totalSeriesComparisonResponse?: RAQIV2QueryResult;
  periodSummary?: RAQIV2PeriodSummary | null;
  comparisonPeriodSummary?: RAQIV2PeriodSummary | null;
};

const combineRAQIV2QueryResponses = (
  responses: RAQIV2QueryResponses,
): {
  response: RAQIV2QueryResult | null;
  comparisonResponse?: RAQIV2QueryResult;
  periodSummary?: RAQIV2PeriodSummary | null;
  comparisonPeriodSummary?: RAQIV2PeriodSummary | null;
} => {
  const hasResponse = responses.response ?? responses.totalSeriesResponse;
  const hasComparison = responses.totalSeriesComparisonResponse ?? responses.comparisonResponse;
  return {
    response: hasResponse
      ? {
          values: [
            ...(responses.totalSeriesResponse?.values ?? []),
            ...(responses.response?.values ?? []),
          ],
        }
      : null,
    comparisonResponse: hasComparison
      ? {
          values: [
            ...(responses.totalSeriesComparisonResponse?.values ?? []),
            ...(responses.comparisonResponse?.values ?? []),
          ],
        }
      : undefined,
    periodSummary: responses.periodSummary,
    comparisonPeriodSummary: responses.comparisonPeriodSummary,
  };
};

export default combineRAQIV2QueryResponses;
