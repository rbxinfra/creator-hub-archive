import {
  TOP_N_OTHER_BREAKDOWN_VALUE,
  processUngroupedOtherResponse as coreProcessUngroupedOtherResponse,
} from '@rbx/creator-analytics/core';
import type { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { AnalyticsQueryGatewayAPIQueryResult as RAQIV2QueryResult } from '@modules/clients/analytics/analyticsQueryGateway';

export { TOP_N_OTHER_BREAKDOWN_VALUE };

export const processUngroupedOtherResponse = (
  otherResponse: RAQIV2QueryResult | undefined | null,
  otherDimensions: readonly RAQIV2Dimension[],
): RAQIV2QueryResult | null => coreProcessUngroupedOtherResponse(otherResponse, otherDimensions);
