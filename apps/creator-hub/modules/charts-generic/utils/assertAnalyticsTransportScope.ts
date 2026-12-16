import { throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import { getMrRouterEnvName } from '@rbx/clients-core/mr-router';

export const assertAnalyticsTransportScope = (signal: AbortSignal, mrRouterEnv: string) => {
  throwIfAborted(signal);
  if (getMrRouterEnvName() !== mrRouterEnv) {
    throw new DOMException('Analytics route changed', 'AbortError');
  }
};
