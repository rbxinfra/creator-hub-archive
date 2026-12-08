import { useCallback } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useQueries } from '@tanstack/react-query';
import type { TLabeledExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import { getResponseFromError } from '@modules/clients/utils';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import type { RAQIV2TimeComparatorQueryResult } from '../adapters/genericRAQIV2TimeComparatorChartAdapter';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type {
  RAQIV2MultiTimeSpecUIQueryRequest,
  RAQIV2UIQueryRequest,
} from '../types/RAQIV2UIQueryRequest';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';

const useTimeComparatorColumnChartQueries = (
  queryRequest: RAQIV2MultiTimeSpecUIQueryRequest,
  isClientCacheDisabled: boolean,
) => {
  const { isEligible } = useAnalyticsRequestEligibility();
  const { client } = useRAQIV2Client(isClientCacheDisabled);

  const makeLabeledRAQIV2Request = useCallback(
    async (
      labeledTimeSpec: TLabeledExplicitTimeRangeSpec,
    ): Promise<RAQIV2TimeComparatorQueryResult> => {
      const { labeledTimeSpecs: _timeSpecs, ...requestWithoutTimeSpecs } = queryRequest;
      const parsedRequest: RAQIV2UIQueryRequest = {
        timeSpec: labeledTimeSpec.timeSpec,
        ...requestWithoutTimeSpecs,
      };
      const result = await makeRAQIV2Request(parsedRequest, client);
      return { ...labeledTimeSpec, ...result };
    },
    [client, queryRequest],
  );

  const combine = useCallback(
    (results: UseQueryResult<RAQIV2TimeComparatorQueryResult>[]) => {
      const isRequestInFlight = results.some((result) => result.fetchStatus === 'fetching');
      const cacheStatuses = results.map((result) =>
        result.dataUpdatedAt > 0 && !result.isFetchedAfterMount
          ? ('hit' as const)
          : ('miss' as const),
      );
      const clientCacheStatus: ClientCacheStatus = isClientCacheDisabled
        ? 'disabled'
        : cacheStatuses.every((status) => status === 'miss')
          ? 'miss'
          : cacheStatuses.every((status) => status === 'hit')
            ? 'hit'
            : 'mixed';
      return {
        orderedData: results.map((result) => result.data ?? null),
        isDataLoading: results.some((result) => result.isPending),
        isRequestInFlight,
        isResponseFailed: results.some((result) => result.isError),
        isUserForbidden: results.some(
          (result) =>
            result.isError &&
            getResponseFromError(result.error)?.status === HttpStatusCodes.FORBIDDEN,
        ),
        clientCacheStatus,
      };
    },
    [isClientCacheDisabled],
  );

  return useQueries({
    queries: queryRequest.labeledTimeSpecs.map((timeSpec) => ({
      queryKey: [
        'TimeComparatorColumnChart',
        timeSpec.timeSpec.startTime.getTime(),
        timeSpec.timeSpec.endTime.getTime(),
        timeSpec.timeSpec.snapGranularity,
        [...(queryRequest.breakdown ?? [])].sort((a, b) => a.localeCompare(b)).join(','),
        [...(queryRequest.filter ?? [])]
          .sort((a, b) => a.dimension.localeCompare(b.dimension))
          .map((filter) => ({
            ...filter,
            values: [...filter.values].sort((a, b) => a.localeCompare(b)),
          })),
        queryRequest.limit,
        queryRequest.granularity,
        queryRequest.resource.id,
        queryRequest.resource.type,
        queryRequest.metric,
      ],
      queryFn: () => makeLabeledRAQIV2Request(timeSpec),
      enabled: isEligible,
      gcTime: 0,
    })),
    combine,
  });
};

export default useTimeComparatorColumnChartQueries;
