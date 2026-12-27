import type { FC } from 'react';
import React, { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRobloxAuthentication } from '@rbx/auth';
import { getMrRouterEnvName } from '@rbx/clients-core/mr-router';
import { RAQIV2WithPollingDefaults } from '@modules/clients/analytics';
import type {
  AnalyticsQueryGatewayAPIQueryRequest,
  AnalyticsQueryGatewayAPIQueryResult,
} from '@modules/clients/analytics/analyticsQueryGateway';
import { makeAnalyticsQueryGatewayClient } from '@modules/clients/analytics/analyticsQueryGateway';
import { getResponseFromError } from '@modules/clients/utils';
import {
  AnalyticsQueryGatewayContext,
  createCachedAnalyticsQueryGatewayClient,
} from '@modules/experience-analytics-shared/context/AnalyticsQueryGatewayProvider';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import {
  getPartialLicenseRequest,
  mergePartialLicenseResult,
} from './hooks/mergePartialLicenseEarnings';

const IPH_AQG_QUERY_KEY_ROOT = ['iph-aqg'] as const;

// The gateway rejects a disabled partial metric with 403 (PermissionDenied) and a user outside its
// eligibility allow list with 400 (FailedPrecondition). Both hold for the session, so the page falls
// back to Full Experience earnings. Any other failure is rethrown so it surfaces and can be retried.
const isPartialLicenseMetricUnavailable = (e: unknown) => {
  const status = getResponseFromError(e)?.status;
  return (
    status === HttpStatusCodes.FORBIDDEN.valueOf() ||
    status === HttpStatusCodes.BAD_REQUEST.valueOf()
  );
};

type QueryFn = (
  request: AnalyticsQueryGatewayAPIQueryRequest,
  signal?: AbortSignal,
) => Promise<AnalyticsQueryGatewayAPIQueryResult>;

/**
 * Provides a scoped AnalyticsQueryGatewayContext for the IPH earnings page.
 *
 * IPH analytics queries must be isolated from the standard creator analytics cache
 * because the same metrics can be fetched for different resource types (universe vs. IPH entity).
 * This interceptor uses a separate 'iph-aqg' cache key namespace so IPH chart data
 * never collides with or evicts regular experience analytics data.
 *
 * The underlying API instance is the shared analytics-query-gateway singleton —
 * no custom auth or base path is needed.
 *
 * When includePartialLicenseEarnings is set, each Full Experience IPH query is also run against
 * the matching partial-license metric and the results are summed, so every chart and table on
 * the page includes Collaboration and Marketplace earnings. The two queries are cached separately
 * and merged per call, so a fallback result is never cached as a merged one. If the partial metric
 * cannot honor the request or is unavailable, the Full Experience result is returned unchanged.
 */
const IphGatewayInterceptor: FC<
  React.PropsWithChildren<{ includePartialLicenseEarnings?: boolean }>
> = ({ children, includePartialLicenseEarnings = false }) => {
  const tanstackCache = useQueryClient();
  const { user } = useRobloxAuthentication();
  const userId = user?.id ?? null;
  // Direct cached readers need the current route without keeping a scope timer alive.
  const getScope = useCallback(
    () => ({
      userId,
      environment: process.env.targetEnvironment,
      buildTarget: process.env.buildTarget,
      mrRouterEnv: getMrRouterEnvName(),
    }),
    [userId],
  );

  const contextValue = useMemo(() => {
    const baseClient = makeAnalyticsQueryGatewayClient(RAQIV2WithPollingDefaults);

    const withPartialLicenseEarnings =
      (runQuery: QueryFn): QueryFn =>
      async (request, signal) => {
        const partialRequest = includePartialLicenseEarnings
          ? getPartialLicenseRequest(request)
          : null;
        if (!partialRequest) {
          return runQuery(request, signal);
        }
        // A failed combined request no longer owns its sibling's polling. Cancel this
        // caller's readers while leaving any other cached readers attached.
        const controller = new AbortController();
        const onAbort = () => controller.abort(signal?.reason);
        signal?.addEventListener('abort', onAbort, { once: true });
        if (signal?.aborted) {
          onAbort();
        }
        try {
          const [full, partial] = await Promise.all([
            runQuery(request, controller.signal),
            runQuery(partialRequest, controller.signal).catch((e: unknown) => {
              if (isPartialLicenseMetricUnavailable(e)) {
                return null;
              }
              throw e;
            }),
          ]);
          return partial ? mergePartialLicenseResult(full, partial) : full;
        } catch (e: unknown) {
          controller.abort();
          throw e;
        } finally {
          signal?.removeEventListener('abort', onAbort);
        }
      };

    const cachedBase = createCachedAnalyticsQueryGatewayClient(baseClient, tanstackCache, {
      queryKeyRoot: IPH_AQG_QUERY_KEY_ROOT,
      getScope,
    });

    const uncached = { ...baseClient, query: withPartialLicenseEarnings(baseClient.query) };
    const cached = { ...uncached, query: withPartialLicenseEarnings(cachedBase.query) };

    const clearCache = () => {
      void tanstackCache.resetQueries({ queryKey: IPH_AQG_QUERY_KEY_ROOT });
    };

    return { uncached, cached, clearCache };
  }, [getScope, includePartialLicenseEarnings, tanstackCache]);

  return (
    <AnalyticsQueryGatewayContext.Provider value={contextValue}>
      {children}
    </AnalyticsQueryGatewayContext.Provider>
  );
};

export default IphGatewayInterceptor;
