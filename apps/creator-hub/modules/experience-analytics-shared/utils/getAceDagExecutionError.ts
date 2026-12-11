import {
  getCoreAceDagExecutionError,
  type AceDagExecutionErrorDetails,
} from '@rbx/creator-analytics/core';
import type { AnalyticsQueryGatewayExecuteDagResult } from '@modules/clients/analytics/analyticsQueryGateway';

const getAceDagExecutionError = (
  response: AnalyticsQueryGatewayExecuteDagResult,
): AceDagExecutionErrorDetails | null => getCoreAceDagExecutionError(response);

export default getAceDagExecutionError;
