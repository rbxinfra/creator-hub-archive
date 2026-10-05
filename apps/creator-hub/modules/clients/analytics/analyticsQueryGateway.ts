import type { RAQIClientOptions } from '@rbx/analytics-query-gateway-helpers';
import { pollAnalyticsOperation } from '@rbx/analytics-query-gateway-helpers';
import createFetchClient from '@rbx/client-analytics-query-gateway';
import type {
  components as AnalyticsQueryGatewayComponents,
  paths as AnalyticsQueryGatewayPaths,
} from '@rbx/client-analytics-query-gateway/openapi-typescript/v1Paths';
import type {
  ExecuteDagRequest as AnalyticsQueryGatewayAPIExecuteDagRequest,
  ExecuteDagResponse as AnalyticsQueryGatewayAPIExecuteDagResponse,
  QueryResult as AnalyticsQueryGatewayAPIQueryResult,
  QueryBreakdown as AnalyticsQueryGatewayAPIQueryBreakdown,
  QueryFilter as AnalyticsQueryGatewayAPIQueryFilter,
  Operation as AnalyticsQueryGatewayAPIOperation,
  DimensionValuesResult as AnalyticsQueryGatewayAPIDimensionValuesResult,
  V1MetricsResourceResourceTypeIdResourceIdPostRequest,
  V1DimensionsResourceResourceTypeIdResourceIdPostRequest,
  V1DagExecutePostOperationRequest,
  V1DagValidatePostOperationRequest,
  V1MetricsMetadataPostOperationRequest,
  MetricMetadataResult as AnalyticsQueryGatewayAPIMetricMetadataResult,
  MetricValue as AnalyticsQueryGatewayAPIMetricValue,
  BreakdownValue as AnalyticsQueryGatewayAPIBreakdownValue,
  DataPoint as AnalyticsQueryGatewayAPIDataPoint,
  BannerConfiguration,
  AnnotationConfiguration,
  ChartWarningConfiguration,
  StatusConfigResponse,
  ValidateDagRequest as AnalyticsQueryGatewayAPIValidateDagRequest,
  ValidateDagResponse as AnalyticsQueryGatewayAPIValidateDagResponse,
  ErrorCode as AnalyticsQueryGatewayDagErrorCode,
  DagError as AnalyticsQueryGatewayDagError,
} from '@rbx/client-analytics-query-gateway/v1';
import {
  AnalyticsQueryGatewayAPIApi,
  ResourceType as AnalyticsQueryGatewayAPIResourceType,
  FilterOperation as AnalyticsQueryGatewayAPIFilterOperation,
  DataStatus as AnalyticsDataStatus,
} from '@rbx/client-analytics-query-gateway/v1';
import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import type { RAQIV2Dimension, TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import { createClientConfiguration } from '../utils/createClientConfiguration';
import { getBEDEV2ServiceBasePath } from '../utils/getBasePaths';
import type {
  ChartResource,
  QueryFilter,
  RAQIV2CombinedAPIQueryRequestBase,
} from './analyticsRAQIShared';
import {
  mapChartResourceTypeToTargetResourceType,
  RAQIV2WithPollingDefaults,
} from './analyticsRAQIShared';
import getNamespacedDimensionsForMetrics from './getNamespacedDimensionsForMetrics';
import sanitizeDagRequest from './sanitizeDagRequest';
import { sanitizeFilterListForBackend } from './sanitizeFilterValuesForBackend';

const configuration = createClientConfiguration('analytics-query-gateway', 'bedev2');

const analyticsQueryGatewayApi = new AnalyticsQueryGatewayAPIApi(configuration);
const analyticsQueryGatewayFetchApi = createFetchClient({
  baseUrl: getBEDEV2ServiceBasePath('analytics-query-gateway'),
  credentials: 'include',
  enableMrRouter: true,
});

export type AnalyticsQueryGatewayAPIQueryRequest = RAQIV2CombinedAPIQueryRequestBase & {
  resource: ChartResource;
};

export type AnalyticsQueryGatewayPeriodSummaryMethod =
  | 'WEIGHTED_AVERAGE'
  | 'AVERAGE_OF_DAILY_VALUES';

export type AnalyticsQueryGatewayPeriodSummary = {
  value: number;
  method: AnalyticsQueryGatewayPeriodSummaryMethod;
};

type AnalyticsQueryGatewayQueryResponse = NonNullable<
  AnalyticsQueryGatewayPaths['/v1/metrics/resource/{resourceType}/id/{resourceId}']['post']['responses']['200']['content']['application/json']
>;
type AnalyticsQueryGatewayPeriodSummaryOperation = NonNullable<
  AnalyticsQueryGatewayQueryResponse['operation']
>;
type AnalyticsQueryGatewayPeriodSummaryResult = {
  values?: Array<{
    breakdownValue?: AnalyticsQueryGatewayComponents['schemas']['BreakdownValue'][];
    periodSummary?: {
      value?: number;
      method?: string;
    };
  }>;
};

export type {
  OperationMetadata as AnalyticsQueryGatewayAPIOperationMetadata,
  QueryError as AnalyticsQueryGatewayAPIQueryError,
} from '@rbx/client-analytics-query-gateway/v1';

// Typed wire contract for ACE DAG errors. Sourced from the same `/v1`
// openapi-generator surface as `executeDag` so `code` is the bounded
// `ErrorCode` union (not a free string) and `context` matches the response
// shape callers actually receive. Re-export here so ACE error types don't
// need the deep client import.
export type { AnalyticsQueryGatewayDagErrorCode };
export type AnalyticsQueryGatewayDagErrorContext = NonNullable<
  AnalyticsQueryGatewayDagError['context']
>;
export type {
  AnalyticsQueryGatewayAPIDataPoint,
  AnalyticsQueryGatewayAPIBreakdownValue,
  AnalyticsQueryGatewayAPIMetricValue,
  AnalyticsQueryGatewayAPIQueryResult,
  AnalyticsQueryGatewayAPIMetricMetadataResult,
  AnnotationConfiguration,
  BannerConfiguration,
  ChartWarningConfiguration,
};
export { AnalyticsQueryGatewayAPIFilterOperation, AnalyticsDataStatus };
export type {
  AnalyticsQueryGatewayAPIExecuteDagRequest,
  AnalyticsQueryGatewayAPIExecuteDagResponse,
  AnalyticsQueryGatewayAPIValidateDagRequest,
  AnalyticsQueryGatewayAPIValidateDagResponse,
};

export type AnalyticsQueryGatewayGetDimensionValuesRequest = {
  resource: ChartResource;
  metrics: TRAQIV2APIMetric[];
  dimension: RAQIV2Dimension;
  startTime: Date;
  endTime: Date;
  filter?: QueryFilter[];
  granularity?: RAQIV2MetricGranularity;
};
export type { AnalyticsQueryGatewayAPIDimensionValuesResult };

export type AnalyticsQueryGatewayGetMetricMetadataRequest = {
  metrics: TRAQIV2APIMetric[];
};

export type AnalyticsQueryGatewayGetStatusConfigRequest = {
  universeId?: number;
};
export type AnalyticsQueryGatewayGetStatusConfigResult = StatusConfigResponse;

export type AnalyticsQueryGatewayExecuteDagRequest = AnalyticsQueryGatewayAPIExecuteDagRequest;
export type AnalyticsQueryGatewayExecuteDagResult = AnalyticsQueryGatewayAPIExecuteDagResponse;
export type AnalyticsQueryGatewayValidateDagRequest = AnalyticsQueryGatewayAPIValidateDagRequest;
export type AnalyticsQueryGatewayValidateDagResult = AnalyticsQueryGatewayAPIValidateDagResponse;

export type AnalyticsQueryGatewayClientWrapper = {
  query(
    queryRequest: AnalyticsQueryGatewayAPIQueryRequest,
  ): Promise<AnalyticsQueryGatewayAPIQueryResult>;
  getPeriodSummary?: (
    queryRequest: AnalyticsQueryGatewayAPIQueryRequest,
  ) => Promise<AnalyticsQueryGatewayPeriodSummary | undefined>;
  getDimensionValues: (
    request: AnalyticsQueryGatewayGetDimensionValuesRequest,
  ) => Promise<AnalyticsQueryGatewayAPIDimensionValuesResult>;
  getMetricMetadata: (
    request: AnalyticsQueryGatewayGetMetricMetadataRequest,
  ) => Promise<AnalyticsQueryGatewayAPIMetricMetadataResult>;
  getStatusConfig: (
    request: AnalyticsQueryGatewayGetStatusConfigRequest,
  ) => Promise<AnalyticsQueryGatewayGetStatusConfigResult>;
  executeDag: (
    request: AnalyticsQueryGatewayExecuteDagRequest,
  ) => Promise<AnalyticsQueryGatewayExecuteDagResult>;
  validateDag: (
    request: AnalyticsQueryGatewayValidateDagRequest,
  ) => Promise<AnalyticsQueryGatewayValidateDagResult>;
};

const analyticsQueryGatewayOperationResponseToResult = ({
  queryResult,
}: AnalyticsQueryGatewayAPIOperation) => {
  if (!queryResult) {
    throw new Error('Error: no query result in analytics-query-gateway operation');
  }
  return queryResult;
};

const analyticsQueryGatewayMakeQueryRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1MetricsResourceResourceTypeIdResourceIdPostRequest,
): Promise<AnalyticsQueryGatewayAPIOperation> => {
  const { operation } = await api.v1MetricsResourceResourceTypeIdResourceIdPost(request);

  if (!operation) {
    throw new Error('Error: no operation in analytics-query-gateway query response');
  }
  return operation;
};

const clientToApiBreakdown = (
  given?: readonly RAQIV2Dimension[],
): AnalyticsQueryGatewayAPIQueryBreakdown[] | undefined => {
  if (!given) {
    return given;
  }
  return given.map((dim) => ({ dimensions: [dim] }));
};

// Wrapper kept for type narrowing (`QueryFilter` -> the gateway's own filter
// type) and for the in-file readability of "client -> api" at the request
// construction sites below. The actual sanitization logic — stripping RAQI
// reserved sentinel values that the druid backend rejects with a 500 — lives
// in `sanitizeFilterValuesForBackend.ts` so it can be unit-tested without
// pulling the gateway's transitive deps into the test runtime.
const clientToApiFilter = (
  given?: readonly QueryFilter[],
): AnalyticsQueryGatewayAPIQueryFilter[] | undefined => sanitizeFilterListForBackend(given);

// gRPC JSON transcoding serializes the proto `PeriodSummaryMethod` enum by its
// full value name, so the wire carries the `PERIOD_SUMMARY_METHOD_` prefix.
const periodSummaryMethodByWireValue: Readonly<
  Record<string, AnalyticsQueryGatewayPeriodSummaryMethod>
> = {
  PERIOD_SUMMARY_METHOD_WEIGHTED_AVERAGE: 'WEIGHTED_AVERAGE',
  PERIOD_SUMMARY_METHOD_AVERAGE_OF_DAILY_VALUES: 'AVERAGE_OF_DAILY_VALUES',
};

const parsePeriodSummaryMethod = (
  value: string | undefined,
): AnalyticsQueryGatewayPeriodSummaryMethod | undefined =>
  value === undefined ? undefined : periodSummaryMethodByWireValue[value];

const getPeriodSummary = (
  result: AnalyticsQueryGatewayPeriodSummaryResult,
): AnalyticsQueryGatewayPeriodSummary | undefined => {
  const periodSummaries = (result.values ?? []).flatMap(
    (metricValue): AnalyticsQueryGatewayPeriodSummary[] => {
      const { periodSummary } = metricValue;
      const method = parsePeriodSummaryMethod(periodSummary?.method);
      // `value` is a proto3 scalar, so a JSON encoder that omits default
      // values drops a true 0. The backend always sets a valid method, so a
      // present method with a missing value means 0.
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

export const fetchAnalyticsQueryGatewayPeriodSummary = async (
  queryRequest: AnalyticsQueryGatewayAPIQueryRequest,
  options: RAQIClientOptions = RAQIV2WithPollingDefaults,
): Promise<AnalyticsQueryGatewayPeriodSummary | undefined> => {
  // The backend computes period summaries only for a `METRIC_GRANULARITY_NONE`
  // query that opts in via `requestSummary`; without it the engine skips the
  // summary entirely (developer-analytics#3917). This companion request is the
  // only analytics query that needs the flag — main chart requests run at a
  // bucketed granularity and never carry a period summary.
  const makeRequest = async (): Promise<AnalyticsQueryGatewayPeriodSummaryOperation> => {
    const resourceType = mapChartResourceTypeToTargetResourceType(
      queryRequest.resource.type,
      AnalyticsQueryGatewayAPIResourceType,
    );
    const { data, error } = await analyticsQueryGatewayFetchApi.POST(
      '/v1/metrics/resource/{resourceType}/id/{resourceId}',
      {
        params: {
          path: { resourceType, resourceId: queryRequest.resource.id.toString() },
        },
        body: {
          resourceType,
          resourceId: queryRequest.resource.id.toString(),
          query: {
            metric: queryRequest.metric,
            startTime: queryRequest.startTime.toISOString(),
            endTime: queryRequest.endTime.toISOString(),
            granularity: RAQIV2MetricGranularity.None,
            filter: clientToApiFilter(queryRequest.filter),
            limit: queryRequest.limit,
            requestSummary: true,
          },
        },
      },
    );
    if (error || !data?.operation) {
      throw new Error('analytics-query-gateway: period summary response has no operation');
    }
    return data.operation;
  };

  return pollAnalyticsOperation(
    makeRequest,
    (operation: AnalyticsQueryGatewayPeriodSummaryOperation) =>
      operation.queryResult
        ? {
            periodSummary: getPeriodSummary(operation.queryResult),
          }
        : undefined,
    options,
  ).then(({ periodSummary }) => periodSummary);
};

const analyticsQueryGatewayGetDimensionResponseToResult = ({
  dimensionValuesResult,
}: AnalyticsQueryGatewayAPIOperation) => {
  if (!dimensionValuesResult) {
    throw new Error('Error: no dimension values result in analytics-query-gateway operation');
  }
  return dimensionValuesResult;
};

const analyticsQueryGatewayMakeGetDimensionValuesRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1DimensionsResourceResourceTypeIdResourceIdPostRequest,
): Promise<AnalyticsQueryGatewayAPIOperation> => {
  const { operation } = await api.v1DimensionsResourceResourceTypeIdResourceIdPost(request);

  if (!operation) {
    throw new Error('Error: no operation in analytics-query-gateway dimension response');
  }
  return operation;
};

const analyticsQueryGatewayGetMetricMetadataResponseToResult = ({
  metricMetadataResult,
}: AnalyticsQueryGatewayAPIOperation) => {
  if (!metricMetadataResult) {
    throw new Error('Error: no dimension values result in analytics-query-gateway operation');
  }
  return metricMetadataResult;
};

const analyticsQueryGatewayMakeGetMetricMetadataRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1MetricsMetadataPostOperationRequest,
): Promise<AnalyticsQueryGatewayAPIOperation> => {
  const { operation } = await api.v1MetricsMetadataPost(request);

  if (!operation) {
    throw new Error('Error: no operation in analytics-query-gateway metric metadata response');
  }
  return operation;
};

const analyticsQueryGatewayMakeExecuteDagRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1DagExecutePostOperationRequest,
): Promise<AnalyticsQueryGatewayExecuteDagResult> => {
  return api.v1DagExecutePost(request);
};

const analyticsQueryGatewayMakeValidateDagRequest = async (
  api: AnalyticsQueryGatewayAPIApi,
  request: V1DagValidatePostOperationRequest,
): Promise<AnalyticsQueryGatewayValidateDagResult> => {
  return api.v1DagValidatePost(request);
};

export const makeAnalyticsQueryGatewayClient = (
  options: RAQIClientOptions,
  api: AnalyticsQueryGatewayAPIApi = analyticsQueryGatewayApi,
): AnalyticsQueryGatewayClientWrapper => {
  const query = async (
    queryRequest: AnalyticsQueryGatewayAPIQueryRequest,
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
      () => analyticsQueryGatewayMakeQueryRequest(api, request),
      analyticsQueryGatewayOperationResponseToResult,
      options,
    );
  };

  const getDimensionValues = async (request: AnalyticsQueryGatewayGetDimensionValuesRequest) => {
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
          dimensions: getNamespacedDimensionsForMetrics(request.dimension, request.metrics),
          startTime: request.startTime.toISOString(),
          endTime: request.endTime.toISOString(),
          filters: clientToApiFilter(request.filter),
          granularity: request.granularity,
        },
      },
    };

    return pollAnalyticsOperation(
      () => analyticsQueryGatewayMakeGetDimensionValuesRequest(api, dimensionValuesRequest),
      analyticsQueryGatewayGetDimensionResponseToResult,
      options,
    );
  };

  const getMetricMetadata = async (request: AnalyticsQueryGatewayGetMetricMetadataRequest) => {
    const metricMetadataRequest: V1MetricsMetadataPostOperationRequest = {
      v1MetricsMetadataPostRequest: {
        query: {
          metrics: request.metrics,
        },
      },
    };
    return pollAnalyticsOperation(
      () => analyticsQueryGatewayMakeGetMetricMetadataRequest(api, metricMetadataRequest),
      analyticsQueryGatewayGetMetricMetadataResponseToResult,
      options,
    );
  };

  const getStatusConfig = async (request: AnalyticsQueryGatewayGetStatusConfigRequest) => {
    return api.v1StatusConfigGet({ universeId: request.universeId });
  };

  const executeDag = async (
    request: AnalyticsQueryGatewayExecuteDagRequest,
  ): Promise<AnalyticsQueryGatewayExecuteDagResult> => {
    return analyticsQueryGatewayMakeExecuteDagRequest(api, {
      v1DagExecutePostRequest: sanitizeDagRequest(request),
    });
  };

  const validateDag = async (
    request: AnalyticsQueryGatewayValidateDagRequest,
  ): Promise<AnalyticsQueryGatewayValidateDagResult> => {
    return analyticsQueryGatewayMakeValidateDagRequest(api, {
      v1DagValidatePostRequest: sanitizeDagRequest(request),
    });
  };

  return {
    query,
    getPeriodSummary: (queryRequest: AnalyticsQueryGatewayAPIQueryRequest) =>
      fetchAnalyticsQueryGatewayPeriodSummary(queryRequest, options),
    getDimensionValues,
    getMetricMetadata,
    getStatusConfig,
    executeDag,
    validateDag,
  };
};
