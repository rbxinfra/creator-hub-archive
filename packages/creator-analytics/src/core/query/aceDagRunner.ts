import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  pollAnalyticsOperation,
  RAQIQueryError,
  type PollableOperation,
  type RAQIClientOptions,
} from '@rbx/analytics-query-gateway-helpers';
import { NodeType as AceNodeType } from '@rbx/client-analytics-query-gateway/v1';
import type {
  AnalyticsQueryGatewayAPIExecuteDagRequest,
  AnalyticsQueryGatewayAPIExecuteDagResponse,
  AnalyticsQueryGatewayClientWrapper,
  CoreQueryFilter,
} from '../client/gatewayClient';
import { useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import {
  requireAnalyticsGatewayClient,
  useAnalyticsGatewayClient,
} from '../host/useAnalyticsGatewayClient';
import { useSurfaceQueryReadiness } from '../state/AnalyticsSurfaceStateScope';
import type { DimensionMetadata } from '../types/metadata';
import { AnalyticsGranularity, type AnalyticsChartResource } from '../types/protocol';
import {
  getComparisonRange,
  type CoreComparisonRangeSpec,
  type CoreComparisonRangeTimeSpec,
} from '../utils/comparisonRange';
import {
  AceDagExecutionError,
  type AceDagComplexityContext,
  type AceDagExecutionErrorDetails,
  type AceDagExecutionErrorSource,
} from './AceDagExecutionError';
import {
  coreChartQueryPolicy,
  RaqiV2QueryKeyRoot,
  isAnalyticsAbortError,
  toCoreAnalyticsQueryError,
} from './queryPolicy';
import { getQuerySourceId } from './querySourceId';
import { buildSnappedTimeSpec, resolveQueryComparison } from './queryWindow';
import {
  combineAnalyticsQueryResponses,
  normalizeTotalSeries,
  sliceAnalyticsQueryResultByTimeRange,
  type CoreAnalyticsQueryResponses,
} from './responseTransforms';
import type { CoreStandardAnalyticsQueryResult } from './useCoreAnalyticsQuery';

export const CORE_DAG_MAIN_OUTPUT_NODE_ID = 'output_main';
export const CORE_DAG_TOTAL_OUTPUT_NODE_ID = 'output_total';

const ACE_DAG_POLL_OPTIONS: RAQIClientOptions = {
  maxAttempts: 6,
  initialPollingInterval: 300,
  maxAccumulativeDelayToStartBackoff: 1200,
};

const toSafeBound = (value: string | null | undefined): string | undefined => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return undefined;
  }
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue >= 0 ? value : undefined;
};

export const parseAceDagComplexityContext = (
  context: Readonly<Record<string, string>> | undefined,
): AceDagComplexityContext | undefined => {
  if (!context) {
    return undefined;
  }
  const limitKind = context.limit_kind;
  if (limitKind === undefined) {
    return undefined;
  }
  const bounds = {
    actual: toSafeBound(context.actual),
    max: toSafeBound(context.max),
  };
  switch (limitKind) {
    case 'nodes':
      return { kind: 'nodes', ...bounds };
    case 'query_nodes':
      return { kind: 'query_nodes', ...bounds };
    case 'depth':
      return { kind: 'depth', ...bounds };
    case 'cost':
      return { kind: 'cost', ...bounds };
    default:
      return { kind: 'unknown', ...bounds };
  }
};

const toNonEmptyString = (value: unknown): string | undefined => {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return undefined;
};

export const getCoreAceDagExecutionError = (
  response: AnalyticsQueryGatewayAPIExecuteDagResponse,
): AceDagExecutionErrorDetails | null => {
  const generatedError = response.result?.errors?.find(
    (entry) => toNonEmptyString(entry.message) ?? toNonEmptyString(entry.code),
  );
  if (!generatedError) {
    return null;
  }

  // DSA-5742: normalize once for classification; retain the raw map for Sentry.
  const rawContext = generatedError.context
    ? Object.fromEntries(
        Object.entries(generatedError.context).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      )
    : undefined;
  const complexity = parseAceDagComplexityContext(rawContext);

  return {
    message:
      toNonEmptyString(generatedError.message) ??
      toNonEmptyString(generatedError.code) ??
      'ACE DAG execution failed',
    code: generatedError.code,
    severity: toNonEmptyString(generatedError.severity),
    nodeId: toNonEmptyString(generatedError.nodeId),
    suggestion: toNonEmptyString(generatedError.suggestion),
    operationId: toNonEmptyString(response.operationId),
    context: complexity ? { complexity } : undefined,
    rawContext,
  };
};

// A computed metric may have one main output and one optional total series.
const MAX_COMPUTED_METRIC_OUTPUTS = 2;

export const adaptCoreExecuteDagResponse = (
  response: AnalyticsQueryGatewayAPIExecuteDagResponse,
): CoreAnalyticsQueryResponses | null => {
  const outputs = response.result?.outputs;
  if (!outputs || outputs.length === 0) {
    return null;
  }

  if (outputs.length > MAX_COMPUTED_METRIC_OUTPUTS) {
    throw new Error(
      `Computed metric DAG expected at most two output nodes, received ${outputs.length}`,
    );
  }
  // Older single-output responses need not identify their main series by node ID.
  const mainOutput = outputs.find((output) => output.nodeId === CORE_DAG_MAIN_OUTPUT_NODE_ID);
  const totalOutput = outputs.find((output) => output.nodeId === CORE_DAG_TOTAL_OUTPUT_NODE_ID);
  const fallbackMain =
    mainOutput === undefined && totalOutput === undefined && outputs.length === 1
      ? outputs[0]
      : undefined;
  const resolvedMain = mainOutput ?? fallbackMain;

  const mainValues = resolvedMain?.timeSeries?.values;
  if (!mainValues || !Array.isArray(mainValues)) {
    return null;
  }

  const adapted: CoreAnalyticsQueryResponses = {
    response: { values: mainValues },
  };
  const totalValues = totalOutput?.timeSeries?.values;
  if (totalValues && Array.isArray(totalValues)) {
    return {
      ...adapted,
      totalSeriesResponse: { values: totalValues },
    };
  }
  return adapted;
};

const dropFailedOptionalNodes = (
  dagRequest: AnalyticsQueryGatewayAPIExecuteDagRequest,
  response: AnalyticsQueryGatewayAPIExecuteDagResponse,
  optionalNodeIds: ReadonlySet<string>,
): AnalyticsQueryGatewayAPIExecuteDagResponse | null => {
  const errors = response.result?.errors;
  const outputs = response.result?.outputs;
  const requiredOutputIds = (dagRequest.graph?.nodes ?? [])
    .filter((node) => node.type === AceNodeType.Output)
    .map((node) => node.id)
    .filter((id): id is string => id != null && !optionalNodeIds.has(id));
  if (
    !errors?.length ||
    requiredOutputIds.length === 0 ||
    !errors.every((error) => error.nodeId != null && optionalNodeIds.has(error.nodeId)) ||
    !requiredOutputIds.every((id) =>
      outputs?.some((output) => output.nodeId === id && output.timeSeries?.values != null),
    )
  ) {
    return null;
  }
  return {
    ...response,
    result: {
      ...response.result,
      errors: [],
      outputs: outputs?.filter(
        (output) => output.nodeId == null || !optionalNodeIds.has(output.nodeId),
      ),
    },
  };
};

export type ExecuteCoreAceDagOptions = {
  readonly onOptionalError?: (error: unknown) => void;
  readonly executionErrorSource?: AceDagExecutionErrorSource;
  readonly optionalNodeIds?: readonly string[];
  readonly signal?: AbortSignal;
};

export const executeCoreAceDagRequest = async (
  client: Pick<AnalyticsQueryGatewayClientWrapper, 'executeDag'>,
  dagRequest: AnalyticsQueryGatewayAPIExecuteDagRequest,
  {
    executionErrorSource = 'generic',
    onOptionalError,
    optionalNodeIds = [],
    signal,
  }: ExecuteCoreAceDagOptions = {},
): Promise<CoreAnalyticsQueryResponses> => {
  const optionalSet = new Set(optionalNodeIds);

  return pollAnalyticsOperation(
    async (): Promise<AnalyticsQueryGatewayAPIExecuteDagResponse & PollableOperation> => {
      const response = await client.executeDag(dagRequest, signal);
      const hasExecutionError = (response.result?.errors?.length ?? 0) > 0;
      const hasOutputs = Boolean(response.result?.outputs?.length);
      // Do not synthesize operation.error: the poller would discard structured ACE details.
      return {
        ...response,
        done: response.pending === false || hasOutputs || hasExecutionError,
      };
    },
    (operation) => {
      const optionalCleaned =
        optionalSet.size > 0 ? dropFailedOptionalNodes(dagRequest, operation, optionalSet) : null;
      if (optionalCleaned) {
        const details = getCoreAceDagExecutionError(operation);
        if (details) {
          onOptionalError?.(new AceDagExecutionError(details, executionErrorSource));
        }
        const adapted = adaptCoreExecuteDagResponse(optionalCleaned);
        if (!adapted) {
          throw new Error('ACE DAG execution did not produce any query results');
        }
        return adapted;
      }

      const dagError = getCoreAceDagExecutionError(operation);
      if (dagError) {
        throw new AceDagExecutionError(dagError, executionErrorSource);
      }

      const adapted = adaptCoreExecuteDagResponse(operation);
      if (!adapted) {
        throw new Error('ACE DAG execution did not produce any query results');
      }
      return adapted;
    },
    ACE_DAG_POLL_OPTIONS,
    signal,
  ).catch((error: unknown) => {
    if (error instanceof RAQIQueryError) {
      throw new AceDagExecutionError(
        {
          message: error.message,
          operationId: error.operationPath,
          code: undefined,
          severity: undefined,
          suggestion: undefined,
          nodeId: undefined,
        },
        executionErrorSource,
      );
    }
    throw error;
  });
};

export type CoreComputedMetricDagBuildParams = {
  readonly resource: AnalyticsChartResource;
  readonly startTime: Date;
  readonly endTime: Date;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly fetchTotalSeries?: boolean;
};

export type CoreComputedMetricSpec = {
  readonly kind: 'computed';
  readonly id: string;
  /** Set for user-authored formulas; identity/smoothing DAGs use the metric's own display semantics. */
  readonly isFormula?: boolean;
  readonly executionErrorSource?: AceDagExecutionErrorSource;
  readonly optionalNodeIds?: readonly string[];
  readonly buildDagRequest: (
    params: CoreComputedMetricDagBuildParams,
  ) => AnalyticsQueryGatewayAPIExecuteDagRequest;
};

export const isCoreComputedMetricSpec = (value: unknown): value is CoreComputedMetricSpec =>
  typeof value === 'object' &&
  value !== null &&
  'kind' in value &&
  (value as { readonly kind?: unknown }).kind === 'computed';

export const useCoreComputedMetricQuery = ({
  resource,
  computedMetric,
  timeSpec: selectedTimeSpec,
  granularity,
  breakdown,
  filter,
  limit,
  fetchTotalSeries = false,
  fetchComparison,
  comparisonRetentionDays,
  enabled = true,
  clientOverride,
  dimensionMetaById,
}: {
  readonly resource: AnalyticsChartResource;
  readonly computedMetric?: CoreComputedMetricSpec;
  readonly timeSpec: CoreComparisonRangeTimeSpec;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly filter?: readonly CoreQueryFilter[];
  readonly limit?: number;
  readonly fetchTotalSeries?: boolean;
  readonly fetchComparison?: CoreComparisonRangeSpec;
  readonly comparisonRetentionDays?: number;
  readonly enabled?: boolean;
  readonly dimensionMetaById: Readonly<Record<string, DimensionMetadata>>;
  readonly clientOverride?: AnalyticsQueryGatewayClientWrapper;
}): CoreStandardAnalyticsQueryResult => {
  const host = useOptionalAnalyticsHost();
  const hostScopeKey = host?.queryScopeKey;
  const hostClient = useAnalyticsGatewayClient();
  const client = clientOverride ?? hostClient;

  const timeSpec = useMemo(
    () => buildSnappedTimeSpec(selectedTimeSpec, selectedTimeSpec.snapGranularity ?? granularity),
    [selectedTimeSpec, granularity],
  );
  const effectiveComparison = useMemo(
    () => resolveQueryComparison(timeSpec, granularity, fetchComparison, comparisonRetentionDays),
    [timeSpec, granularity, fetchComparison, comparisonRetentionDays],
  );
  const { isActive, isWaitingForDates } = useSurfaceQueryReadiness(
    enabled && Boolean(computedMetric) && !resource.isLoading && resource.id > 0,
  );
  const dagParams = { resource, granularity, breakdown, filter, limit, fetchTotalSeries };
  const mainDag =
    isActive && client
      ? computedMetric?.buildDagRequest({
          ...dagParams,
          startTime: timeSpec.startTime,
          endTime: timeSpec.endTime,
        })
      : undefined;
  const comparisonWindow = effectiveComparison
    ? getComparisonRange(
        timeSpec,
        granularity,
        effectiveComparison.relativeOffset,
        effectiveComparison.customStartDate,
      )
    : undefined;
  const comparisonDag =
    mainDag && comparisonWindow
      ? computedMetric?.buildDagRequest({
          ...dagParams,
          startTime: comparisonWindow.comparisonStartDate,
          endTime: comparisonWindow.comparisonEndDate,
        })
      : undefined;

  const normalize = (res: CoreAnalyticsQueryResponses) =>
    res.totalSeriesResponse
      ? {
          ...res,
          totalSeriesResponse: normalizeTotalSeries(res.totalSeriesResponse, (dim) =>
            Boolean(breakdown?.includes(dim) && dimensionMetaById[dim]?.isDurationBucket),
          ),
        }
      : res;

  type ComputedQueryBundle = {
    readonly partial: boolean;
    readonly combined: NonNullable<CoreStandardAnalyticsQueryResult['data']>;
    readonly rawResponses: CoreAnalyticsQueryResponses;
  };

  const query = useQuery<ComputedQueryBundle>({
    queryKey: [
      ...RaqiV2QueryKeyRoot,
      'core-computed',
      hostScopeKey ?? null,
      getQuerySourceId(client),
      resource.type,
      resource.id,
      computedMetric?.id,
      computedMetric?.executionErrorSource,
      computedMetric?.optionalNodeIds,
      granularity,
      breakdown?.filter((dim) => dimensionMetaById[dim]?.isDurationBucket),
      timeSpec,
      comparisonDag,
      mainDag,
      comparisonWindow?.comparisonStartDate.toISOString() ?? null,
      comparisonWindow?.comparisonEndDate.toISOString() ?? null,
    ],
    enabled: isActive,
    subscribed: isActive,
    ...coreChartQueryPolicy,
    staleTime: (entry) => (entry.state.data?.partial ? 0 : coreChartQueryPolicy.staleTime),
    queryFn: async ({ signal }): Promise<ComputedQueryBundle> => {
      requireAnalyticsGatewayClient(client);
      if (!computedMetric || !mainDag) {
        throw new Error('An active computed metric requires a DAG request.');
      }
      let partial = false;
      const options = {
        executionErrorSource: computedMetric.executionErrorSource,
        optionalNodeIds: computedMetric.optionalNodeIds,
        onOptionalError: (error: unknown) => {
          partial = true;
          host?.onError?.(error, { scope: 'optional-node' });
        },
        signal,
      };
      const [mainRes, compRes] = await Promise.all([
        executeCoreAceDagRequest(client, mainDag, options).catch((error: unknown) => {
          // A structured ACE error is terminal (never retried), unlike transport errors.
          if (!signal.aborted && error instanceof AceDagExecutionError) {
            host?.onError?.(error, { scope: 'request' });
          }
          throw error;
        }),
        comparisonDag
          ? executeCoreAceDagRequest(client, comparisonDag, options).catch((error: unknown) => {
              if (signal.aborted || isAnalyticsAbortError(error)) {
                throw error;
              }
              partial = true;
              host?.onError?.(error, { scope: 'comparison' });
              return undefined;
            })
          : undefined,
      ]);
      const mainResponses = normalize(mainRes);
      const combinedMain = combineAnalyticsQueryResponses(mainResponses);
      const slicedMain = combinedMain.response
        ? sliceAnalyticsQueryResultByTimeRange(
            combinedMain.response,
            timeSpec.startTime,
            timeSpec.endTime,
            granularity === AnalyticsGranularity.None,
          )
        : combinedMain.response;

      if (!comparisonWindow || !compRes) {
        return {
          partial,
          combined: { response: slicedMain },
          rawResponses: mainResponses,
        };
      }

      const comparisonResponses = normalize(compRes);
      const combinedComp = combineAnalyticsQueryResponses(comparisonResponses);
      const slicedComp = combinedComp.response
        ? sliceAnalyticsQueryResultByTimeRange(
            combinedComp.response,
            comparisonWindow.comparisonStartDate,
            comparisonWindow.comparisonEndDate,
            granularity === AnalyticsGranularity.None,
          )
        : (combinedComp.response ?? undefined);

      return {
        partial,
        combined: {
          response: slicedMain,
          comparisonResponse: slicedComp,
        },
        rawResponses: {
          ...mainResponses,
          comparisonResponse: comparisonResponses.response ?? undefined,
          totalSeriesComparisonResponse: comparisonResponses.totalSeriesResponse,
        },
      };
    },
  });

  const { refetch } = query;
  const refresh = useCallback(() => {
    if (isActive) {
      void refetch();
    }
  }, [isActive, refetch]);
  const isCancelled = isAnalyticsAbortError(query.error);
  const queryError =
    isActive && query.isError && !isCancelled ? toCoreAnalyticsQueryError(query.error) : null;

  return {
    effectiveTimeSpec: timeSpec,
    effectiveComparison,
    data: isWaitingForDates || isCancelled ? null : (query.data?.combined ?? null),
    rawResponses: isWaitingForDates || isCancelled ? null : (query.data?.rawResponses ?? null),
    queryError,
    error: queryError?.cause ?? null,
    isDataLoading:
      isWaitingForDates || (isActive && (isCancelled || query.isPending || query.isFetching)),
    isResponseFailed: queryError !== null,
    isUserForbidden: queryError?.kind === 'forbidden',
    refresh,
  };
};
