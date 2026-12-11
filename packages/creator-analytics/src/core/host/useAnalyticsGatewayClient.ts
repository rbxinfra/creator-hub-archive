import type { AnalyticsQueryGatewayClientWrapper } from '../client/gatewayClient';
import { useOptionalAnalyticsHost } from './AnalyticsHostProvider';

/** Render-only hosts and consumers outside a provider have no gateway. */
export const useAnalyticsGatewayClient = (): AnalyticsQueryGatewayClientWrapper | undefined =>
  useOptionalAnalyticsHost()?.queryGatewayClient;

export function requireAnalyticsGatewayClient(
  client: AnalyticsQueryGatewayClientWrapper | undefined,
): asserts client is AnalyticsQueryGatewayClientWrapper {
  if (!client) {
    throw new Error('Analytics gateway client is not configured on AnalyticsHostProvider.');
  }
}
