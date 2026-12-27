import type { RAQIClientOptions } from '@rbx/analytics-query-gateway-helpers';
import { pollAnalyticsOperation, throwIfAborted } from '@rbx/analytics-query-gateway-helpers';
import type {
  AnalyticsQueryGatewayAPIApi,
  AnnotationConfiguration,
  BannerConfiguration,
  BreakdownValue as AnalyticsQueryGatewayAPIBreakdownValue,
  ChartWarningConfiguration,
  DagError as AnalyticsQueryGatewayDagError,
  DataPoint as AnalyticsQueryGatewayAPIDataPoint,
  Dimension as AnalyticsQueryGatewayAPIDimension,
  DimensionValuesResult as AnalyticsQueryGatewayAPIDimensionValuesResult,
  ErrorCode as AnalyticsQueryGatewayDagErrorCode,
  ExecuteDagRequest as AnalyticsQueryGatewayAPIExecuteDagRequest,
  ExecuteDagResponse as AnalyticsQueryGatewayAPIExecuteDagResponse,
  MetricMetadataResult as AnalyticsQueryGatewayAPIMetricMetadataResult,
  MetricValue as AnalyticsQueryGatewayAPIMetricValue,
  Operation as AnalyticsQueryGatewayAPIOperation,
  OperationMetadata as AnalyticsQueryGatewayAPIOperationMetadata,
  QueryBreakdown as AnalyticsQueryGatewayAPIQueryBreakdown,
  QueryError as AnalyticsQueryGatewayAPIQueryError,
  QueryFilter as AnalyticsQueryGatewayAPIQueryFilter,
  QueryResult as AnalyticsQueryGatewayAPIQueryResult,
  StatusConfigResponse,
  V1DimensionsResourceResourceTypeIdResourceIdPostRequest,
  V1MetricsMetadataPostOperationRequest,
  V1MetricsResourceResourceTypeIdResourceIdPostRequest,
  ValidateDagRequest as AnalyticsQueryGatewayAPIValidateDagRequest,
  ValidateDagResponse as AnalyticsQueryGatewayAPIValidateDagResponse,
} from '@rbx/client-analytics-query-gateway/v1';
import {
  PeriodSummaryMethod as AnalyticsQueryGatewayAPIPeriodSummaryMethod,
  ResourceType as AnalyticsQueryGatewayAPIResourceType,
} from '@rbx/client-analytics-query-gateway/v1';
import { getMrRouterEnvName } from '@rbx/clients-core/mr-router';
import type { DimensionNamespaceMapping } from '../types/metadata';
import {
  AnalyticsGranularity,
  type AnalyticsChartResource,
  type AnalyticsFilterOperation,
} from '../types/protocol';
import { resolveNamespacedDimensionsForMetrics } from './resolveNamespacedDimensions';
import {
  mapChartResourceTypeToTargetResourceType,
  sanitizeDagRequest,
  sanitizeFilterListForBackend,
} from './sanitizeFilterValues';

export const ANALYTICS_GATEWAY_POLLING_DEFAULTS = {
  maxAttempts: 20,
  initialPollingInterval: 1500,
  maxAccumulativeDelayToStartBackoff: 4500,
} as const satisfies RAQIClientOptions;

export type CoreQueryFilter<TDimension extends string = string> = {
  dimension: TDimension;
  values: string[];
  operation?: AnalyticsFilterOperation;
};

export type CoreGatewayQueryRequest<
  TMetric extends string = string,
  TDimension extends string = string,
  TGranularity extends AnalyticsGranularity = AnalyticsGranularity,
> = {
  resource: AnalyticsChartResource;
  metric: TMetric;
  startTime: Date;
  endTime: Date;
  granularity: TGranularity;
  breakdown?: readonly TDimension[];
  filter?: readonly CoreQueryFilter<TDimension>[];
  limit?: number;
};

export type CoreGatewayGetDimensionValuesRequest<
  TMetric extends string = string,
  TDimension extends string = string,
  TGranularity extends AnalyticsGranularity = AnalyticsGranularity,
> = {
  resource: AnalyticsChartResource;
  metrics: TMetric[];
  dimension: TDimension;
  /** Required for a core gateway read; configured callers can use their catalog default. */
  readonly namespacesByMetric?: DimensionNamespaceMapping;
  startTime: Date;
  endTime: Date;
  filter?: CoreQueryFilter<TDimension>[];
  granularity?: TGranularity;
};

export type CoreGatewayGetMetricMetadataRequest<TMetric extends string = string> = {
  metrics: TMetric[];
};

export type CoreGatewayGetStatusConfigRequest = {
  universeId?: number;
};

export type AnalyticsQueryGatewayPeriodSummaryMethod =
  | 'WEIGHTED_AVERAGE'
  | 'AVERAGE_OF_DAILY_VALUES';

export type AnalyticsQueryGatewayPeriodSummary = {
  value: number;
  method: AnalyticsQueryGatewayPeriodSummaryMethod;
};

export type DimensionNamespaceResolver<
  TDimension extends string = string,
  TMetric extends string = string,
> = (dimension: TDimension, metrics: TMetric[]) => AnalyticsQueryGatewayAPIDimension[];

export type AnalyticsQueryGatewayClientWrapper<
  TMetric extends string = string,
  TDimension extends string = string,
  TGranularity extends AnalyticsGranularity = AnalyticsGranularity,
> = {
  query(
    queryRequest: CoreGatewayQueryRequest<TMetric, TDimension, TGranularity>,
    signal?: AbortSignal,
  ): Promise<AnalyticsQueryGatewayAPIQueryResult>;
  getPeriodSummary?: (
    queryRequest: CoreGatewayQueryRequest<TMetric, TDimension, TGranularity>,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayPeriodSummary | undefined>;
  getDimensionValues: (
    request: CoreGatewayGetDimensionValuesRequest<TMetric, TDimension, TGranularity>,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayAPIDimensionValuesResult>;
  getMetricMetadata: (
    request: CoreGatewayGetMetricMetadataRequest<TMetric>,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayAPIMetricMetadataResult>;
  getStatusConfig: (
    request: CoreGatewayGetStatusConfigRequest,
    signal?: AbortSignal,
  ) => Promise<StatusConfigResponse>;
  executeDag: (
    request: AnalyticsQueryGatewayAPIExecuteDagRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayAPIExecuteDagResponse>;
  validateDag: (
    request: AnalyticsQueryGatewayAPIValidateDagRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayAPIValidateDagResponse>;
};

export type {
  AnalyticsQueryGatewayAPIBreakdownValue,
  AnalyticsQueryGatewayAPIDataPoint,
  AnalyticsQueryGatewayAPIDimensionValuesResult,
  AnalyticsQueryGatewayAPIExecuteDagRequest,
  AnalyticsQueryGatewayAPIExecuteDagResponse,
  AnalyticsQueryGatewayAPIMetricMetadataResult,
  AnalyticsQueryGatewayAPIMetricValue,
  AnalyticsQueryGatewayAPIOperationMetadata,
  AnalyticsQueryGatewayAPIQueryError,
  AnalyticsQueryGatewayAPIQueryResult,
  AnalyticsQueryGatewayAPIValidateDagRequest,
  AnalyticsQueryGatewayAPIValidateDagResponse,
  AnalyticsQueryGatewayDagError,
  AnalyticsQueryGatewayDagErrorCode,
  AnnotationConfiguration,
  BannerConfiguration,
  ChartWarningConfiguration,
  StatusConfigResponse,
};

const operationResponseToQueryResult = ({ queryResult }: AnalyticsQueryGatewayAPIOperation) => {
  if (!queryResult) {
    throw new Error('Error: no query result in analytics-query-gateway operation');
  }
  return queryResult;
};

const makeGatewayQueryRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1MetricsResourceResourceTypeIdResourceIdPostRequest,
  signal?: AbortSignal,
): Promise<AnalyticsQueryGatewayAPIOperation> => {
  const { operation } = await api.v1MetricsResourceResourceTypeIdResourceIdPost(
    request,
    signal ? { signal } : undefined,
  );
  if (!operation) {
    throw new Error('Error: no operation in analytics-query-gateway query response');
  }
  return operation;
};

const clientToApiBreakdown = (
  given?: readonly string[],
): AnalyticsQueryGatewayAPIQueryBreakdown[] | undefined => {
  if (!given) {
    return given;
  }
  return given.map((dim) => ({ dimensions: [dim] }));
};

// Convert at the gateway boundary so no caller can send display-only sentinels to Druid.
const clientToApiFilter = (
  given?: readonly CoreQueryFilter[],
): AnalyticsQueryGatewayAPIQueryFilter[] | undefined => sanitizeFilterListForBackend(given);

// gRPC JSON transcoding sends the full proto enum name, including the PERIOD_SUMMARY_METHOD_ prefix.
const PERIOD_SUMMARY_METHOD_BY_API_VALUE: Readonly<
  Record<string, AnalyticsQueryGatewayPeriodSummaryMethod>
> = {
  [AnalyticsQueryGatewayAPIPeriodSummaryMethod.WeightedAverage]: 'WEIGHTED_AVERAGE',
  [AnalyticsQueryGatewayAPIPeriodSummaryMethod.AverageOfDailyValues]: 'AVERAGE_OF_DAILY_VALUES',
};

const parsePeriodSummaryMethod = (
  value: string | undefined,
): AnalyticsQueryGatewayPeriodSummaryMethod | undefined =>
  value === undefined ? undefined : PERIOD_SUMMARY_METHOD_BY_API_VALUE[value];

const extractPeriodSummary = (
  result: AnalyticsQueryGatewayAPIQueryResult,
): AnalyticsQueryGatewayPeriodSummary | undefined => {
  const periodSummaries = (result.values ?? []).flatMap(
    (metricValue): AnalyticsQueryGatewayPeriodSummary[] => {
      const { periodSummary } = metricValue;
      const method = parsePeriodSummaryMethod(periodSummary?.method);
      // Proto3 encoders can omit a scalar's default value. The backend sets the
      // method for a real summary, so a present method with no value means zero.
      const value = periodSummary?.value ?? 0;
      return (metricValue.breakdownValue ?? []).length === 0 &&
        method !== undefined &&
        Number.isFinite(value)
        ? [{ value, method }]
        : [];
    },
  );
  return periodSummaries.length === 1 ? periodSummaries[0] : undefined;
};

// Middleware reads the MrRouter route on each HTTP call. Don't poll a different
// environment while the query observer is still catching up with a route change.
const onCurrentRoute = <T>(call: () => Promise<T>, signal?: AbortSignal) => {
  const route = getMrRouterEnvName();
  return () => {
    throwIfAborted(signal);
    if (signal && getMrRouterEnvName() !== route) {
      throw new DOMException('Analytics route changed', 'AbortError');
    }
    return call();
  };
};

export const fetchAnalyticsPeriodSummary = async <
  TMetric extends string = string,
  TDimension extends string = string,
  TGranularity extends AnalyticsGranularity = AnalyticsGranularity,
>(
  queryRequest: CoreGatewayQueryRequest<TMetric, TDimension, TGranularity>,
  api: AnalyticsQueryGatewayAPIApi,
  options: RAQIClientOptions = ANALYTICS_GATEWAY_POLLING_DEFAULTS,
  signal?: AbortSignal,
): Promise<AnalyticsQueryGatewayPeriodSummary | undefined> => {
  // Only this unbucketed companion request opts in with requestSummary. Without
  // it the backend skips the summary; bucketed chart queries never return one
  // (developer-analytics#3917).
  const resourceFields = {
    resourceType: mapChartResourceTypeToTargetResourceType(
      queryRequest.resource.type,
      AnalyticsQueryGatewayAPIResourceType,
    ),
    resourceId: queryRequest.resource.id.toString(),
  };
  const request: V1MetricsResourceResourceTypeIdResourceIdPostRequest = {
    ...resourceFields,
    queryRequest: {
      ...resourceFields,
      query: {
        metric: queryRequest.metric,
        startTime: queryRequest.startTime.toISOString(),
        endTime: queryRequest.endTime.toISOString(),
        granularity: AnalyticsGranularity.None,
        filter: clientToApiFilter(queryRequest.filter),
        limit: queryRequest.limit,
        requestSummary: true,
      },
    },
  };

  const polled = await pollAnalyticsOperation(
    onCurrentRoute(() => makeGatewayQueryRequest(api, request, signal), signal),
    (operation: AnalyticsQueryGatewayAPIOperation) =>
      operation.queryResult
        ? {
            periodSummary: extractPeriodSummary(operation.queryResult),
          }
        : undefined,
    options,
    signal,
  );
  return polled.periodSummary;
};

const operationResponseToDimensionResult = ({
  dimensionValuesResult,
}: AnalyticsQueryGatewayAPIOperation) => {
  if (!dimensionValuesResult) {
    throw new Error('Error: no dimension values result in analytics-query-gateway operation');
  }
  return dimensionValuesResult;
};

const makeGetDimensionValuesRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1DimensionsResourceResourceTypeIdResourceIdPostRequest,
  signal?: AbortSignal,
): Promise<AnalyticsQueryGatewayAPIOperation> => {
  const { operation } = await api.v1DimensionsResourceResourceTypeIdResourceIdPost(
    request,
    signal ? { signal } : undefined,
  );
  if (!operation) {
    throw new Error('Error: no operation in analytics-query-gateway dimension response');
  }
  return operation;
};

const operationResponseToMetricMetadataResult = ({
  metricMetadataResult,
}: AnalyticsQueryGatewayAPIOperation) => {
  if (!metricMetadataResult) {
    throw new Error('Error: no dimension values result in analytics-query-gateway operation');
  }
  return metricMetadataResult;
};

const makeGetMetricMetadataRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1MetricsMetadataPostOperationRequest,
  signal?: AbortSignal,
): Promise<AnalyticsQueryGatewayAPIOperation> => {
  const { operation } = await api.v1MetricsMetadataPost(request, signal ? { signal } : undefined);
  if (!operation) {
    throw new Error('Error: no operation in analytics-query-gateway metric metadata response');
  }
  return operation;
};

export const createAnalyticsQueryGatewayClient = <
  TMetric extends string = string,
  TDimension extends string = string,
  TGranularity extends AnalyticsGranularity = AnalyticsGranularity,
>({
  api,
  options = ANALYTICS_GATEWAY_POLLING_DEFAULTS,
}: {
  api: AnalyticsQueryGatewayAPIApi;
  options?: RAQIClientOptions;
}): AnalyticsQueryGatewayClientWrapper<TMetric, TDimension, TGranularity> => {
  const query = async (
    queryRequest: CoreGatewayQueryRequest<TMetric, TDimension, TGranularity>,
    signal?: AbortSignal,
  ): Promise<AnalyticsQueryGatewayAPIQueryResult> => {
    const resourceFields = {
      resourceType: mapChartResourceTypeToTargetResourceType(
        queryRequest.resource.type,
        AnalyticsQueryGatewayAPIResourceType,
      ),
      resourceId: queryRequest.resource.id.toString(),
    };
    const request: V1MetricsResourceResourceTypeIdResourceIdPostRequest = {
      ...resourceFields,
      queryRequest: {
        ...resourceFields,
        query: {
          metric: queryRequest.metric,
          startTime: queryRequest.startTime.toISOString(),
          endTime: queryRequest.endTime.toISOString(),
          granularity: queryRequest.granularity,
          breakdown: clientToApiBreakdown(queryRequest.breakdown),
          filter: clientToApiFilter(queryRequest.filter),
          limit: queryRequest.limit,
        },
      },
    };

    return pollAnalyticsOperation(
      onCurrentRoute(() => makeGatewayQueryRequest(api, request, signal), signal),
      operationResponseToQueryResult,
      options,
      signal,
    );
  };

  const getDimensionValues = async (
    request: CoreGatewayGetDimensionValuesRequest<TMetric, TDimension, TGranularity>,
    signal?: AbortSignal,
  ) => {
    const resourceFields = {
      resourceType: mapChartResourceTypeToTargetResourceType(
        request.resource.type,
        AnalyticsQueryGatewayAPIResourceType,
      ),
      resourceId: request.resource.id.toString(),
    };
    const dimensionValuesRequest: V1DimensionsResourceResourceTypeIdResourceIdPostRequest = {
      ...resourceFields,
      dimensionValuesRequest: {
        ...resourceFields,
        query: {
          ...resourceFields,
          dimensions: resolveNamespacedDimensionsForMetrics(
            request.dimension,
            request.namespacesByMetric,
            request.metrics,
          ),
          startTime: request.startTime.toISOString(),
          endTime: request.endTime.toISOString(),
          filters: clientToApiFilter(request.filter),
          granularity: request.granularity,
        },
      },
    };

    return pollAnalyticsOperation(
      onCurrentRoute(
        () => makeGetDimensionValuesRequest(api, dimensionValuesRequest, signal),
        signal,
      ),
      operationResponseToDimensionResult,
      options,
      signal,
    );
  };

  const getMetricMetadata = async (
    request: CoreGatewayGetMetricMetadataRequest<TMetric>,
    signal?: AbortSignal,
  ) => {
    const metricMetadataRequest: V1MetricsMetadataPostOperationRequest = {
      v1MetricsMetadataPostRequest: {
        query: {
          metrics: request.metrics,
        },
      },
    };
    return pollAnalyticsOperation(
      onCurrentRoute(
        () => makeGetMetricMetadataRequest(api, metricMetadataRequest, signal),
        signal,
      ),
      operationResponseToMetricMetadataResult,
      options,
      signal,
    );
  };

  const getStatusConfig = async (
    request: CoreGatewayGetStatusConfigRequest,
    signal?: AbortSignal,
  ) => {
    return api.v1StatusConfigGet(
      { universeId: request.universeId },
      signal ? { signal } : undefined,
    );
  };

  const executeDag = async (
    request: AnalyticsQueryGatewayAPIExecuteDagRequest,
    signal?: AbortSignal,
  ): Promise<AnalyticsQueryGatewayAPIExecuteDagResponse> => {
    return api.v1DagExecutePost(
      {
        v1DagExecutePostRequest: sanitizeDagRequest(request),
      },
      signal ? { signal } : undefined,
    );
  };

  const validateDag = async (
    request: AnalyticsQueryGatewayAPIValidateDagRequest,
    signal?: AbortSignal,
  ): Promise<AnalyticsQueryGatewayAPIValidateDagResponse> => {
    return api.v1DagValidatePost(
      {
        v1DagValidatePostRequest: sanitizeDagRequest(request),
      },
      signal ? { signal } : undefined,
    );
  };

  return {
    query,
    getPeriodSummary: (queryRequest, signal) =>
      fetchAnalyticsPeriodSummary(queryRequest, api, options, signal),
    getDimensionValues,
    getMetricMetadata,
    getStatusConfig,
    executeDag,
    validateDag,
  };
};
