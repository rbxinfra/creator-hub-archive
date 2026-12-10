import { stripFetchComparisonForBreakdown as coreStripFetchComparisonForBreakdown } from '@rbx/creator-analytics/core';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import type { MakeRAQIV2RequestOptions } from './makeRAQIV2Request';

const stripFetchComparisonForBreakdown = (
  request: Pick<RAQIV2UIQueryRequest, 'breakdown' | 'metricVariant'>,
  options?: MakeRAQIV2RequestOptions,
): MakeRAQIV2RequestOptions | undefined => coreStripFetchComparisonForBreakdown(request, options);

export default stripFetchComparisonForBreakdown;
