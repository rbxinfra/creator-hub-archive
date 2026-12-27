import { assertAnalyticsTransportScope } from '@modules/charts-generic/utils/assertAnalyticsTransportScope';
import { createCachedAnalyticsQueryGatewayClient } from '../context/AnalyticsQueryGatewayProvider';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import makeRAQIV2Request, {
  type MakeRAQIV2RequestOptions,
  type RAQIV2CombinedAPIClientWrapper,
} from '../utils/makeRAQIV2Request';
import { withRAQIV2Transport } from '../utils/withRAQIV2Transport';
import type { AnalyticsQueryExecutionContext } from './analyticsQueryTypes';

/** Keep gateway sharing and its freshness deadline inside a domain execution. */
export const createAnalyticsDomainClient = (
  client: RAQIV2CombinedAPIClientWrapper,
  context: AnalyticsQueryExecutionContext,
): RAQIV2CombinedAPIClientWrapper =>
  withRAQIV2Transport(
    {
      ...client,
      platformGatewayRAQIClient: context.ignoreCache
        ? client.platformGatewayRAQIClient
        : createCachedAnalyticsQueryGatewayClient(
            client.platformGatewayRAQIClient,
            context.queryClient,
            {
              staleTime: context.staleTime,
              getScope: () => context.scope,
              forceRefresh: context.forceRefresh,
              onDataUpdatedAt: context.onDataUpdatedAt,
            },
          ),
    },
    context.signal,
    context.scope.mrRouterEnv,
  );

export const makeAnalyticsDomainRequest = async (
  request: RAQIV2UIQueryRequest,
  client: RAQIV2CombinedAPIClientWrapper,
  options: MakeRAQIV2RequestOptions | undefined,
  context: AnalyticsQueryExecutionContext,
) => {
  const data = await makeRAQIV2Request(
    request,
    createAnalyticsDomainClient(client, context),
    options,
    {
      onPartialFailure: context.onPartialFailure,
    },
  );
  assertAnalyticsTransportScope(context.signal, context.scope.mrRouterEnv);
  return data;
};
