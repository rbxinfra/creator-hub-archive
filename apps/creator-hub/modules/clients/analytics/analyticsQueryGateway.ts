import type { RAQIClientOptions } from '@rbx/analytics-query-gateway-helpers';
import type {
  AnnotationConfiguration,
  BannerConfiguration,
  BreakdownValue as AnalyticsQueryGatewayAPIBreakdownValue,
  ChartWarningConfiguration,
  DagError as AnalyticsQueryGatewayDagError,
  DataPoint as AnalyticsQueryGatewayAPIDataPoint,
  DimensionValuesResult as AnalyticsQueryGatewayAPIDimensionValuesResult,
  ErrorCode as AnalyticsQueryGatewayDagErrorCode,
  ExecuteDagRequest as AnalyticsQueryGatewayAPIExecuteDagRequest,
  ExecuteDagResponse as AnalyticsQueryGatewayAPIExecuteDagResponse,
  MetricMetadataResult as AnalyticsQueryGatewayAPIMetricMetadataResult,
  MetricValue as AnalyticsQueryGatewayAPIMetricValue,
  QueryResult as AnalyticsQueryGatewayAPIQueryResult,
  StatusConfigResponse,
  ValidateDagRequest as AnalyticsQueryGatewayAPIValidateDagRequest,
  ValidateDagResponse as AnalyticsQueryGatewayAPIValidateDagResponse,
} from '@rbx/client-analytics-query-gateway/v1';
import {
  AnalyticsQueryGatewayAPIApi,
  DataStatus as AnalyticsDataStatus,
  FilterOperation as AnalyticsQueryGatewayAPIFilterOperation,
} from '@rbx/client-analytics-query-gateway/v1';
import { createConfiguredQueryGatewayClient } from '@rbx/creator-analytics/configured';
import { fetchAnalyticsPeriodSummary } from '@rbx/creator-analytics/core';
import type {
  RAQIV2Dimension,
  RAQIV2MetricGranularity,
  TRAQIV2APIMetric,
} from '@rbx/creator-hub-analytics-config';
import { createClientConfiguration } from '../utils/createClientConfiguration';
import type {
  ChartResource,
  QueryFilter,
  RAQIV2CombinedAPIQueryRequestBase,
} from './analyticsRAQIShared';
import { RAQIV2WithPollingDefaults } from './analyticsRAQIShared';

const configuration = createClientConfiguration('analytics-query-gateway', 'bedev2');

export const analyticsQueryGatewayApi = new AnalyticsQueryGatewayAPIApi(configuration);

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

export type {
  OperationMetadata as AnalyticsQueryGatewayAPIOperationMetadata,
  QueryError as AnalyticsQueryGatewayAPIQueryError,
} from '@rbx/client-analytics-query-gateway/v1';

// Keep ACE error codes and context tied to the same wire contract as executeDag.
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
    signal?: AbortSignal,
  ): Promise<AnalyticsQueryGatewayAPIQueryResult>;
  getPeriodSummary?: (
    queryRequest: AnalyticsQueryGatewayAPIQueryRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayPeriodSummary | undefined>;
  getDimensionValues: (
    request: AnalyticsQueryGatewayGetDimensionValuesRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayAPIDimensionValuesResult>;
  getMetricMetadata: (
    request: AnalyticsQueryGatewayGetMetricMetadataRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayAPIMetricMetadataResult>;
  getStatusConfig: (
    request: AnalyticsQueryGatewayGetStatusConfigRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayGetStatusConfigResult>;
  executeDag: (
    request: AnalyticsQueryGatewayExecuteDagRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayExecuteDagResult>;
  validateDag: (
    request: AnalyticsQueryGatewayValidateDagRequest,
    signal?: AbortSignal,
  ) => Promise<AnalyticsQueryGatewayValidateDagResult>;
};

export const fetchAnalyticsQueryGatewayPeriodSummary = async (
  queryRequest: AnalyticsQueryGatewayAPIQueryRequest,
  options: RAQIClientOptions = RAQIV2WithPollingDefaults,
  signal?: AbortSignal,
  api: AnalyticsQueryGatewayAPIApi = analyticsQueryGatewayApi,
): Promise<AnalyticsQueryGatewayPeriodSummary | undefined> =>
  fetchAnalyticsPeriodSummary<TRAQIV2APIMetric, RAQIV2Dimension, RAQIV2MetricGranularity>(
    queryRequest,
    api,
    options,
    signal,
  );

export const makeAnalyticsQueryGatewayClient = (
  options: RAQIClientOptions,
  api: AnalyticsQueryGatewayAPIApi = analyticsQueryGatewayApi,
): AnalyticsQueryGatewayClientWrapper => createConfiguredQueryGatewayClient({ api, options });
