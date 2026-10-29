import type { FC } from 'react';
import React, { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RAQIV2WithPollingDefaults } from '@modules/clients/analytics';
import type {
  AnalyticsQueryGatewayAPIQueryRequest,
  AnalyticsQueryGatewayAPIQueryResult,
} from '@modules/clients/analytics/analyticsQueryGateway';
import { makeAnalyticsQueryGatewayClient } from '@modules/clients/analytics/analyticsQueryGateway';
import { getResponseFromError } from '@modules/clients/utils';
import { AnalyticsQueryGatewayContext } from '@modules/experience-analytics-shared/context/AnalyticsQueryGatewayProvider';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import {
  getPartialLicenseRequest,
  mergePartialLicenseResult,
} from './hooks/mergePartialLicenseEarnings';

const makeIphQueryKey = (request: AnalyticsQueryGatewayAPIQueryRequest) =>
  JSON.stringify([
    'iph-analytics-query-gateway',
    request.resource.type,
    request.metric,
    request.startTime,
    request.endTime,
    request.granularity,
    [...(request.breakdown ?? [])].sort((a, b) => a.localeCompare(b)),
    [...(request.filter ?? [])].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  ]);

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

  const contextValue = useMemo(() => {
    const baseClient = makeAnalyticsQueryGatewayClient(RAQIV2WithPollingDefaults);

    const withPartialLicenseEarnings =
      (runQuery: QueryFn): QueryFn =>
      async (request) => {
        const partialRequest = includePartialLicenseEarnings
          ? getPartialLicenseRequest(request)
          : null;
        if (!partialRequest) {
          return runQuery(request);
        }
        const [full, partial] = await Promise.all([
          runQuery(request),
          runQuery(partialRequest).catch((e: unknown) => {
            if (isPartialLicenseMetricUnavailable(e)) {
              return null;
            }
            throw e;
          }),
        ]);
        return partial ? mergePartialLicenseResult(full, partial) : full;
      };

    const fetchCached: QueryFn = (request) =>
      tanstackCache.fetchQuery({
        queryKey: ['iph-aqg', makeIphQueryKey(request)],
        queryFn: () => baseClient.query(request),
        staleTime: Infinity,
      });

    const uncached = { ...baseClient, query: withPartialLicenseEarnings(baseClient.query) };
    const cached = { ...uncached, query: withPartialLicenseEarnings(fetchCached) };

    const clearCache = () => {
      void tanstackCache.resetQueries({ queryKey: ['iph-aqg'] });
    };

    return { uncached, cached, clearCache };
  }, [includePartialLicenseEarnings, tanstackCache]);

  return (
    <AnalyticsQueryGatewayContext.Provider value={contextValue}>
      {children}
    </AnalyticsQueryGatewayContext.Provider>
  );
};

export default IphGatewayInterceptor;
