'use memo';

import { useCallback, useMemo, useState } from 'react';
import {
  RAQIV2Dimension,
  RAQIV2DimensionDisplayConfig,
  RAQIV2DimensionValueType,
  resolveConfiguredContextMetricsToDefaultApiMetrics,
  type ConfiguredAnalyticsContextMetric,
  type TRAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import {
  cleanDimensionValueScopingFilters,
  mergeDimensionValuesResponse,
} from '@rbx/creator-analytics/core';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import type {
  RAQIV2ChartResource,
  RAQIV2BreakdownValue,
  RAQIV2APIQueryFilter,
} from '@modules/clients/analytics';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  useCachedAnalyticsQueryGateway,
  useUncachedAnalyticsQueryGateway,
} from '../context/AnalyticsQueryGatewayProvider';
import type TDateRangeSelection from '../types/DateRangeSelection';
import { isLoadingRAQIV2Prerequisites } from '../utils/RAQIV2InternalException';
import resolveDateRangeSelection from '../utils/resolveDateRangeSelection';
import { analyticsQueryResultToGenericChartState } from './analyticsQueryResultAdapters';
import { createAnalyticsDomainClient } from './makeAnalyticsDomainRequest';
import useAnalyticsDomainRequestPath from './useAnalyticsDomainRequestPath';
import useAnalyticsQuery from './useAnalyticsQuery';
import useApiRequest, {
  type TUseApiRequestOptions,
  type TUseApiRequestResponse,
} from './useApiRequest';

export type RAQIV2CombinedDimensionValuesResult = null | {
  values: Array<RAQIV2BreakdownValue>;
};

const RaqiDimensionValuesQueryKeyRoot = ['analytics', 'raqi-dimension-values', 1] as const;

type RaqiDimensionValuesResult = Omit<
  TUseApiRequestResponse<RAQIV2CombinedDimensionValuesResult>,
  'requestIdentity'
>;

const fetchDimensionValues = async (
  input: {
    resource: RAQIV2ChartResource;
    dimension: TRAQIV2Dimension;
    apiMetrics: ReturnType<typeof resolveConfiguredContextMetricsToDefaultApiMetrics>;
    startTime: Date;
    endTime: Date;
    dimensionValueType: RAQIV2DimensionValueType;
    scopingFilters: RAQIV2APIQueryFilter[] | undefined;
  },
  client: ReturnType<typeof useUncachedAnalyticsQueryGateway>,
): Promise<RAQIV2CombinedDimensionValuesResult> => {
  switch (input.dimensionValueType) {
    case RAQIV2DimensionValueType.Dynamic:
    case RAQIV2DimensionValueType.DynamicWithPreset:
      break;
    case RAQIV2DimensionValueType.Enum:
      return null;
    default: {
      const exhaustiveCheck: never = input.dimensionValueType;
      throw new Error(
        `Unknown dimension value type ${String(exhaustiveCheck)} for dimension ${input.dimension}`,
      );
    }
  }
  if (
    isLoadingRAQIV2Prerequisites(input.resource) ||
    !isValidEnumValue(RAQIV2Dimension, input.dimension) ||
    // Wait for a metric to scope the lookup while dependent filters are resolving.
    input.apiMetrics.length === 0
  ) {
    return null;
  }
  const { values: responseValues } = await client.getDimensionValues({
    resource: input.resource,
    metrics: input.apiMetrics,
    dimension: input.dimension,
    startTime: input.startTime,
    endTime: input.endTime,
    filter: input.scopingFilters ? [...input.scopingFilters] : undefined,
  });
  const values = mergeDimensionValuesResponse(responseValues, input.dimension);
  return values ? { values } : null;
};

const useRAQIV2DimensionValuesRequest = (
  resource: RAQIV2ChartResource,
  dimension: TRAQIV2Dimension,
  contextMetrics: readonly ConfiguredAnalyticsContextMetric[],
  dateRangeSelection?: TDateRangeSelection,
  // Optional scoping filters forwarded to the gateway. Used so dependent
  // dimensions (e.g. PlaceVersion, whose YAML declares `required_dimensions:
  // [Place]`) can be narrowed by the values currently picked in sibling
  // filter dropdowns.
  filter?: readonly RAQIV2APIQueryFilter[],
  requestOptions?: Pick<TUseApiRequestOptions, 'refetchShouldSetLoading'>,
): RaqiDimensionValuesResult => {
  const path = useAnalyticsDomainRequestPath();
  const { client: cachedGateway } = useCachedAnalyticsQueryGateway();
  const gateway = useUncachedAnalyticsQueryGateway();

  const { valueType: dimensionValueType } = RAQIV2DimensionDisplayConfig[dimension];

  const { startDate: bundleStartTime, endDate: bundleEndTime } =
    useAnalyticsCurrentDateRangeBundle();
  // The gateway requires concrete API metrics. Explore resolves non-default fanout choices
  // before calling this hook. Sort metrics and filters so equivalent sets share one key.
  const apiMetrics = useMemo(
    () => resolveConfiguredContextMetricsToDefaultApiMetrics(contextMetrics).sort(),
    [contextMetrics],
  );

  const { startTime, endTime } = useMemo(() => {
    if (dateRangeSelection) {
      return resolveDateRangeSelection(dateRangeSelection);
    }
    return { startTime: bundleStartTime, endTime: bundleEndTime };
  }, [dateRangeSelection, bundleStartTime, bundleEndTime]);

  // Strip filters that target the dimension we're loading values for —
  // we want the full set of available values, not just ones already
  // selected — and drop empty-value entries so we don't no-op filter on
  // the backend.
  const cleanedScopingFilters = useMemo(
    () =>
      cleanDimensionValueScopingFilters(filter, dimension)
        ?.map((candidate) => ({
          ...candidate,
          values: [...(candidate.values ?? [])].sort(),
        }))
        .sort((left, right) =>
          left.dimension < right.dimension ? -1 : left.dimension > right.dimension ? 1 : 0,
        ),
    [filter, dimension],
  );

  const input = {
    resource,
    dimension,
    apiMetrics,
    startTime,
    endTime,
    dimensionValueType,
    scopingFilters: cleanedScopingFilters,
  };
  // The legacy effect keys off its callback. Equivalent inline filters must keep that callback stable.
  const signature = JSON.stringify(input);
  const [previous, setPrevious] = useState({ signature, input });
  if (previous.signature !== signature) {
    setPrevious({ signature, input });
  }
  const legacyRequest = useCallback(
    () => fetchDimensionValues(previous.input, cachedGateway),
    [previous.input, cachedGateway],
  );
  const legacy = useApiRequest(legacyRequest, {
    ...requestOptions,
    clearDataOnForbidden: true,
    enabled: path === 'legacy' && !resource.isLoading,
  });
  const query = useAnalyticsQuery<typeof input, RAQIV2CombinedDimensionValuesResult>({
    definition: {
      keyRoot: RaqiDimensionValuesQueryKeyRoot,
      execute: (request, context) =>
        fetchDimensionValues(
          request,
          createAnalyticsDomainClient({ platformGatewayRAQIClient: gateway }, context)
            .platformGatewayRAQIClient,
        ),
    },
    retryOnMount: true,
    enabled: path === 'query' && !resource.isLoading,
    input,
  });
  if (path !== 'query') {
    return legacy;
  }
  const state = analyticsQueryResultToGenericChartState(query);
  return {
    ...state,
    isDataLoading:
      state.isDataLoading ||
      (requestOptions?.refetchShouldSetLoading === true && query.isRefreshing),
    data: query.data,
    refresh: query.refresh,
    requestVersion: query.requestVersion,
  };
};

export default useRAQIV2DimensionValuesRequest;
