import { adaptCoreExecuteDagResponse } from '@rbx/creator-analytics/core';
import type { AnalyticsQueryGatewayExecuteDagResult } from '@modules/clients/analytics/analyticsQueryGateway';
import type { RAQIV2QueryResponses } from '../combineRAQIV2QueryResponses';

const adaptExecuteDagResponseToRAQIV2Result = (
  response: AnalyticsQueryGatewayExecuteDagResult,
): RAQIV2QueryResponses | null => {
  return adaptCoreExecuteDagResponse(response);
};

export default adaptExecuteDagResponseToRAQIV2Result;
