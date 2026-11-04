import { throwIfAborted, withAnalyticsAbort } from '@rbx/analytics-query-gateway-helpers';
import { getMrRouterEnvName } from '@rbx/clients-core/mr-router';
import type { AnalyticsQueryGatewayClientWrapper } from '@modules/clients/analytics/analyticsQueryGateway';
import type { RAQIV2CombinedAPIClientWrapper } from './makeRAQIV2Request';

export const assertRAQIV2TransportScope = (signal: AbortSignal, mrRouterEnv: string) => {
  throwIfAborted(signal);
  if (getMrRouterEnvName() !== mrRouterEnv) {
    throw new DOMException('Analytics route changed', 'AbortError');
  }
};

/** Bind one shared TanStack Query execution to every fanout, metadata, and DAG call. */
export const withRAQIV2Transport = (
  clients: RAQIV2CombinedAPIClientWrapper,
  signal: AbortSignal,
  mrRouterEnv: string,
): RAQIV2CombinedAPIClientWrapper => {
  const gateway = clients.platformGatewayRAQIClient;
  const bind =
    <TRequest, TResult>(call: (request: TRequest, signal?: AbortSignal) => Promise<TResult>) =>
    async (request: TRequest): Promise<TResult> => {
      assertRAQIV2TransportScope(signal, mrRouterEnv);
      const result = await withAnalyticsAbort(() => {
        assertRAQIV2TransportScope(signal, mrRouterEnv);
        return call(request, signal);
      }, signal);
      assertRAQIV2TransportScope(signal, mrRouterEnv);
      return result;
    };
  const platformGatewayRAQIClient: AnalyticsQueryGatewayClientWrapper = {
    query: bind((request, abort) => gateway.query(request, abort)),
    getDimensionValues: bind((request, abort) => gateway.getDimensionValues(request, abort)),
    getMetricMetadata: bind((request, abort) => gateway.getMetricMetadata(request, abort)),
    getStatusConfig: bind((request, abort) => gateway.getStatusConfig(request, abort)),
    executeDag: bind((request, abort) => gateway.executeDag(request, abort)),
    validateDag: bind((request, abort) => gateway.validateDag(request, abort)),
    getPeriodSummary: bind(
      (request, abort) => gateway.getPeriodSummary?.(request, abort) ?? Promise.resolve(undefined),
    ),
  };
  return { platformGatewayRAQIClient, signal };
};
