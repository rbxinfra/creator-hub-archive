import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import isComparisonWithinRetention from './isComparisonWithinRetention';
import type { MakeRAQIV2RequestOptions } from './makeRAQIV2Request';
import stripFetchComparisonForBreakdown from './stripFetchComparisonForBreakdown';

export const resolveRAQIV2RequestOptions = (
  request: Pick<RAQIV2UIQueryRequest, 'metric' | 'timeSpec' | 'breakdown' | 'metricVariant'>,
  options: MakeRAQIV2RequestOptions | undefined,
): MakeRAQIV2RequestOptions => {
  const callerOptions = stripFetchComparisonForBreakdown(request, options) ?? {};
  const resolvedOptions: MakeRAQIV2RequestOptions = {
    ...callerOptions,
    enableAceVariantFanout: options?.enableAceVariantFanout ?? true,
  };

  if (
    !resolvedOptions.fetchComparison ||
    isComparisonWithinRetention(request.metric, request.timeSpec, resolvedOptions.fetchComparison)
  ) {
    return resolvedOptions;
  }

  return { ...resolvedOptions, fetchComparison: undefined };
};
