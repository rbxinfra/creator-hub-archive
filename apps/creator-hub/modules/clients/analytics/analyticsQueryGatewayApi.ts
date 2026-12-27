import { AnalyticsQueryGatewayAPIApi } from '@rbx/client-analytics-query-gateway/v1';
import { createClientConfiguration } from '../utils/createClientConfiguration';

export const analyticsQueryGatewayApi = new AnalyticsQueryGatewayAPIApi(
  createClientConfiguration('analytics-query-gateway', 'bedev2'),
);
