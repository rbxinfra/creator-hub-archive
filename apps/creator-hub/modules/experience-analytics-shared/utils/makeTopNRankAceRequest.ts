/**
 * ACE path for standard (non-computed) TopN / rank breakdowns such as
 * TopCountries and TopLocales.
 *
 * ## When this module runs
 * `makeTopNRankAceRequest` is the entry point. It returns a populated
 * `RAQIV2QueryResponses` when the request is eligible for ACE rank emission,
 * otherwise `null` so `makeRAQIV2Request` can fall back to the legacy FE
 * TopN pre-query / stitch path.
 *
 * Eligibility (all must hold):
 * - at least one TopN pseudo-dimension breakdown is present
 * - no competing concerns: everything listed in `LegacyTopNOnlyFeatures`, or a
 *   comparison whose rank window cannot be pinned to the primary period
 *
 * ## DAG shapes
 * Built by `buildStandardRankDagRequest`:
 *
 * Non-comparison:
 *   query_main (rank BreakdownSpec on TopN dims) -> output_main
 *   optional: query_total -> output_total
 *
 * Comparison (rank edges via `dynamicFilterBindings`, not graph edges):
 *                            +-- CONTAINS -----> query_main  -> output_main
 *   query_rank_selection ----+
 *                            +-- NOT_CONTAINS -> query_other -> output_other
 *   optional: query_total -> output_total
 *
 * Rank selection uses the primary query window (pinned via
 * `orderTimeRangeDays` when the TopN config would otherwise rank over the
 * combined comparison span). Main + Other then run over the combined
 * [comparisonStart, primaryEnd] range; the executor slices that single
 * response into primary vs comparison series.
 *
 * ## Other vs total
 * - `query_other` / `output_other`: remainder aggregate outside the ranked
 *   set (NotContains on rank-selection values). Labeled with the TopN Other
 *   sentinel in the response adapter.
 * - `query_total` / `output_total`: independent unranked total branch. Do not
 *   confuse with Other.
 *
 * @see topNPseudoDimensionToAceConfig for display-config -> TopNConfig mapping
 * @see processUngroupedOtherResponse for Other sentinel labeling
 */
import {
  NodeType as AceNodeType,
  ResourceType as AceResourceType,
  type BreakdownSpec,
  type DagExecutionContext as AceDagExecutionContext,
  type DagGraph as AceDagGraph,
  type DagNode as AceDagNode,
  type DynamicFilterBinding,
  type QueryFilter,
  type QueryNodeConfig,
} from '@rbx/client-analytics-query-gateway/v1';
import {
  RAQIV2MetricGranularity,
  type RAQIV2Dimension,
  type TRAQIV2APIMetric,
  type TRAQIV2UIMetric,
  type TUIPseudoDimensionTopNBreakdownConfig,
} from '@rbx/creator-analytics/configured';
import type { AnalyticsQueryGatewayExecuteDagRequest } from '@modules/clients/analytics/analyticsQueryGateway';
import { AnalyticsQueryGatewayAPIFilterOperation as RAQIV2FilterOperation } from '@modules/clients/analytics/analyticsQueryGateway';
import type {
  FilterOperation as TRAQIV2FilterOperation,
  QueryFilter as RAQIV2APIQueryFilter,
} from '@modules/clients/analytics/analyticsRAQIShared';
import { mapChartResourceTypeToTargetResourceType } from '@modules/clients/analytics/analyticsRAQIShared';
import { isDurationBucketDimension } from '../constants/RAQIV2DurationBucketDimensions';
import { DAY_MS, HOUR_MS } from '../constants/timeConstants';
import type { RAQIV2CombinedUIQueryRequestWithoutMetric } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from './combineRAQIV2QueryResponses';
import {
  MAIN_OUTPUT_NODE_ID,
  TOTAL_OUTPUT_NODE_ID,
} from './computedMetrics/buildComputedMetricDag';
import {
  dimensionToRankBreakdownSpec,
  SuppressRankedOtherSeries,
  topNConfigToRankBreakdownSpec,
  type RankBreakdownSpec,
  type RankQueryNodeConfig,
} from './computedMetrics/rankBreakdownSpec';
import {
  topNPseudoDimensionToAceConfig,
  type RankOrderWindow,
  type RankTopNConfig,
} from './computedMetrics/topNPseudoDimensionToAceConfig';
import getComparisonRange, {
  FetchComparisonSeriesMode,
  type ComparisonRangeSpec,
} from './getComparisonRange';
import isCumulativeComparison from './isCumulativeComparison';
import makeACERequest, { type ACERequestClients, type DagResultAdapter } from './makeACERequest';
import type { OtherSeriesSelection } from './otherSeriesSelection';
import sliceRAQIV2QueryResultByTimeRange from './sliceRAQIV2QueryResultByTimeRange';
import { processUngroupedOtherResponse } from './topNResponseUtils';

/**
 * Query node ids in the rank DAG. Output nodes reference a query node by id, so
 * naming them makes a mis-wired edge a compile error instead of an orphan node.
 */
const RankQueryNodeId = {
  RankSelection: 'query_rank_selection',
  Main: 'query_main',
  Other: 'query_other',
  Total: 'query_total',
} as const;
type TRankQueryNodeId = (typeof RankQueryNodeId)[keyof typeof RankQueryNodeId];

const OTHER_OUTPUT_NODE_ID = 'output_other';
// ACE RankOrderWindow.MaxWindow.
const MAX_TRAILING_PERIOD_WINDOW_MS = 366 * DAY_MS;

/**
 * Request features only the legacy FE TopN flow implements. Grouped into one
 * parameter so a new exclusion is a single added key — the eligibility check
 * reads every value, so it is impossible to declare a concern and forget to
 * honor it.
 */
type LegacyTopNOnlyFeatures = {
  // DEPRECATED(DSA-6561): each key keeps a request on the legacy FE TopN path.
  // Remove a key once ACE covers it, and delete the legacy path when none remain.
  hasLabelOrderedBreakdown: boolean;
  hasMetricFanoutBreakdown: boolean;
};

type RankComparison = ComparisonRangeSpec & { mode: FetchComparisonSeriesMode };
type RankedVariantFanout = { metric: TRAQIV2UIMetric; breakdownSpec: BreakdownSpec };

/**
 * The parts of a query request the rank DAG actually reads. Narrower than
 * `RAQIV2CombinedUIQueryRequest` on purpose: metric and breakdown are passed
 * explicitly, so accepting the full request would give the builder two
 * divergable sources of truth for both.
 */
type RankDagRequestSpec = Pick<
  RAQIV2CombinedUIQueryRequestWithoutMetric,
  'resource' | 'granularity' | 'timeSpec' | 'limit'
>;

type MakeTopNRankAceRequestParams = {
  clients: RankACERequestClients;
  request: RankDagRequestSpec;
  metric: TRAQIV2APIMetric;
  /** Non-TopN breakdown dimensions already resolved to API dimensions. */
  apiBreakdown: readonly RAQIV2Dimension[];
  /** TopN pseudo-dimension configs (e.g. TopCountries) from the UI breakdown. */
  topNBreakdownConfigs: readonly TUIPseudoDimensionTopNBreakdownConfig[];
  variantFanout?: RankedVariantFanout;
  /**
   * The request's filters, split into the selection a filtered Other series
   * complements and the scope every query applies. Requests without filtered
   * Other carry every filter as scope.
   */
  otherSeriesSelection: OtherSeriesSelection;
  fetchTotalSeries?: boolean;
  comparison?: RankComparison;
  /**
   * Rank over the full primary timeSpec instead of the config's trailing window,
   * matching legacy discovery for gap-filled charts. With a comparison, a primary
   * span that cannot be expressed as whole days or hourly buckets retains the
   * legacy path so the rank window stays exact.
   */
  useFullPrimaryRankWindow?: boolean;
  legacyOnlyFeatures: LegacyTopNOnlyFeatures;
};

type RankACERequestClients = ACERequestClients & { onPartialFailure?: () => void };

// A total is optional enrichment. Preserve healthy required outputs when only
// its query/output nodes fail, matching the legacy best-effort total request.
const OPTIONAL_TOTAL_NODE_IDS = [RankQueryNodeId.Total, TOTAL_OUTPUT_NODE_ID];

// Maps field by field rather than spreading: the RAQI filter and the gateway's
// generated filter are independently generated types, and a spread would
// silently forward any field one gains that the other does not model.
const toAceQueryFilters = (
  filters: readonly RAQIV2APIQueryFilter[] | undefined,
): QueryFilter[] | undefined =>
  filters?.map(({ dimension, values, operation }) => ({
    dimension,
    values: [...values],
    operation,
  }));

const toNonEmptyAceQueryFilters = (
  filters: readonly RAQIV2APIQueryFilter[],
): QueryFilter[] | undefined => (filters.length > 0 ? toAceQueryFilters(filters) : undefined);

/** Passthrough (unranked) dims + TopN dims carrying `dimensionBreakdown.rank`. */
const buildRankBreakdownSpecs = (
  apiBreakdown: readonly RAQIV2Dimension[],
  topNConfigs: readonly RankTopNConfig[],
  otherSeriesDimensions: readonly RAQIV2Dimension[],
): RankBreakdownSpec[] => {
  const rankedDimensions = new Set(topNConfigs.map((config) => config.dimension));
  const otherDimensions = new Set(otherSeriesDimensions);
  return [
    ...apiBreakdown
      .filter((dimension) => !rankedDimensions.has(dimension))
      .map((dimension) =>
        dimensionToRankBreakdownSpec(dimension, {
          includeOtherSeries: otherDimensions.has(dimension),
        }),
      ),
    ...topNConfigs.map(topNConfigToRankBreakdownSpec),
  ];
};

/**
 * Rank-selection node specs for comparison drop every `otherSeries` marker and
 * explicitly suppress Other on ranked specs, so the source contains only
 * concrete selected values that are safe to bind as Contains/NotContains
 * filters. Rendered Other series are produced by `query_main` and the
 * NotContains `query_other` branch.
 */
const buildRankSelectionBreakdownSpecs = (
  apiBreakdown: readonly RAQIV2Dimension[],
  topNConfigs: readonly RankTopNConfig[],
  otherSeriesDimensions: readonly RAQIV2Dimension[],
): RankBreakdownSpec[] =>
  buildRankBreakdownSpecs(apiBreakdown, topNConfigs, otherSeriesDimensions).map((spec) => {
    const { otherSeries: _otherSeries, ...dimensionBreakdown } = spec.dimensionBreakdown;
    return {
      ...spec,
      dimensionBreakdown:
        dimensionBreakdown.rank == null
          ? dimensionBreakdown
          : { ...dimensionBreakdown, ...SuppressRankedOtherSeries },
    };
  });

const buildDynamicRankFilterBindings = (
  topNConfigs: readonly RankTopNConfig[],
  operation: TRAQIV2FilterOperation,
): DynamicFilterBinding[] =>
  topNConfigs.map((config) => ({
    input: RankQueryNodeId.RankSelection,
    dimension: config.dimension,
    operation,
  }));

/**
 * Other-branch bindings: NotContains when Other is included, Contains when
 * excluded (in which case no Other branch is built at all, see
 * `getOtherRemainderDimensions`).
 */
const buildDynamicOtherRankFilterBindings = (
  topNConfigs: readonly RankTopNConfig[],
): DynamicFilterBinding[] =>
  topNConfigs.map((config) => ({
    input: RankQueryNodeId.RankSelection,
    dimension: config.dimension,
    operation: config.includeOtherSeries
      ? RAQIV2FilterOperation.NotContains
      : RAQIV2FilterOperation.Contains,
  }));

/** Ranked dimensions that need a synthetic Other bucket in the response. */
const getOtherRemainderDimensions = (topNConfigs: readonly RankTopNConfig[]): RAQIV2Dimension[] =>
  topNConfigs.filter((config) => config.includeOtherSeries).map((config) => config.dimension);

const getComparisonRankWindow = (
  { timeSpec, granularity }: RankDagRequestSpec,
  useFullPrimaryRankWindow: boolean | undefined,
): RankOrderWindow | undefined => {
  const durationMs = timeSpec.endTime.getTime() - timeSpec.startTime.getTime();
  if (!useFullPrimaryRankWindow || (durationMs > 0 && durationMs % DAY_MS === 0)) {
    return { trailingDays: { days: Math.max(1, Math.ceil(durationMs / DAY_MS)) } };
  }
  if (
    granularity === RAQIV2MetricGranularity.OneHour &&
    durationMs > 0 &&
    durationMs <= MAX_TRAILING_PERIOD_WINDOW_MS &&
    durationMs % HOUR_MS === 0
  ) {
    return { trailingPeriods: { periods: durationMs / HOUR_MS } };
  }
  return undefined;
};

/**
 * Maps ACE DAG outputs back to the RAQI-shaped response the chart stack expects:
 * main series, optional Other (sentinel-labeled), optional total.
 */
const adaptStandardRankDagResponseToRAQIV2Result =
  (otherDimensions: readonly RAQIV2Dimension[]): DagResultAdapter<RAQIV2QueryResponses> =>
  (response) => {
    const outputs = response.result?.outputs;
    if (!outputs || outputs.length === 0) {
      return null;
    }

    const mainValues = outputs.find((output) => output.nodeId === MAIN_OUTPUT_NODE_ID)?.timeSeries
      ?.values;
    if (!mainValues) {
      return null;
    }

    const result: RAQIV2QueryResponses = {
      response: { values: mainValues },
    };

    const otherValues = outputs.find((output) => output.nodeId === OTHER_OUTPUT_NODE_ID)?.timeSeries
      ?.values;
    if (otherValues) {
      const otherResponse = processUngroupedOtherResponse({ values: otherValues }, otherDimensions);
      if (otherResponse) {
        result.response = {
          values: [...mainValues, ...(otherResponse.values ?? [])],
        };
      }
    }

    const totalValues = outputs.find((output) => output.nodeId === TOTAL_OUTPUT_NODE_ID)?.timeSeries
      ?.values;
    if (totalValues) {
      result.totalSeriesResponse = { values: totalValues };
    }

    return result;
  };

const buildOutputNode = (outputNodeId: string, input: TRankQueryNodeId): AceDagNode => ({
  id: outputNodeId,
  type: AceNodeType.Output,
  outputConfig: {
    input,
    alias: outputNodeId,
  },
});

/**
 * Builds the standard TopN rank DAG.
 *
 * Non-comparison:
 *   query_main (rank BreakdownSpec) -> output_main
 *
 * Comparison (rank edges are `dynamicFilterBindings`, not graph edges):
 *                            +-- CONTAINS -----> query_main  -> output_main
 *   query_rank_selection ----+
 *                            +-- NOT_CONTAINS -> query_other -> output_other
 *
 *   query_total -> output_total  (optional and independent)
 *
 * `query_other` omits the ranked dimensions from its breakdown, so it returns
 * the filtered aggregate outside the primary-window Top N. The response adapter
 * labels that aggregate as the TopN "Other" sentinel and appends it to the main
 * values. `query_total` is a separate unranked total branch and must not be
 * confused with `query_other`.
 */
const buildStandardRankDagRequest = ({
  request,
  metric,
  apiBreakdown,
  topNConfigs,
  otherSeriesSelection,
  fetchTotalSeries,
  useDynamicFilterBindings = false,
  variantFanout,
}: {
  request: RankDagRequestSpec;
  metric: TRAQIV2APIMetric;
  apiBreakdown: readonly RAQIV2Dimension[];
  topNConfigs: readonly RankTopNConfig[];
  otherSeriesSelection: OtherSeriesSelection;
  fetchTotalSeries?: boolean;
  useDynamicFilterBindings?: boolean;
  variantFanout?: RankedVariantFanout;
}): AnalyticsQueryGatewayExecuteDagRequest => {
  const {
    dimensions: otherSeriesDimensions,
    selectionFilters,
    scopeFilters,
  } = otherSeriesSelection;
  // Main, rank selection, and TopN Other apply scope + selection; ACE builds a
  // filtered Other by dropping the selection from main. The total applies scope
  // alone, so it equals the selected series plus Other.
  const filters = toNonEmptyAceQueryFilters([...scopeFilters, ...selectionFilters]);
  const rankBreakdownSpecs = useDynamicFilterBindings
    ? buildRankSelectionBreakdownSpecs(apiBreakdown, topNConfigs, otherSeriesDimensions)
    : buildRankBreakdownSpecs(apiBreakdown, topNConfigs, otherSeriesDimensions);

  const rankQueryConfig: QueryNodeConfig = {
    metric: !useDynamicFilterBindings && variantFanout ? variantFanout.metric : metric,
    filters,
    breakdownSpecs:
      !useDynamicFilterBindings && variantFanout
        ? [...rankBreakdownSpecs, variantFanout.breakdownSpec]
        : rankBreakdownSpecs,
    // Comparison discovery must include every ranked value. The caller's cap
    // applies to the returned series, not the values bound into the main query.
    limit: useDynamicFilterBindings ? undefined : request.limit,
  };
  const mainQueryConfig: QueryNodeConfig = useDynamicFilterBindings
    ? {
        metric: variantFanout?.metric ?? metric,
        limit: request.limit,
        breakdownSpecs: [
          ...apiBreakdown.map((dimension) =>
            dimensionToRankBreakdownSpec(dimension, {
              includeOtherSeries: otherSeriesDimensions.includes(dimension),
            }),
          ),
          ...(variantFanout ? [variantFanout.breakdownSpec] : []),
        ],
        filters,
        dynamicFilterBindings: buildDynamicRankFilterBindings(
          topNConfigs,
          RAQIV2FilterOperation.Contains,
        ),
      }
    : rankQueryConfig;

  // Base path: query_main -> output_main. In the comparison DAG,
  // query_rank_selection is prepended and query_main consumes its dimension
  // values through the CONTAINS binding in mainQueryConfig.
  const nodes: AceDagNode[] = [
    ...(useDynamicFilterBindings
      ? [
          {
            id: RankQueryNodeId.RankSelection,
            type: AceNodeType.Query,
            queryConfig: rankQueryConfig,
          },
        ]
      : []),
    {
      id: RankQueryNodeId.Main,
      type: AceNodeType.Query,
      queryConfig: mainQueryConfig,
    },
    buildOutputNode(MAIN_OUTPUT_NODE_ID, RankQueryNodeId.Main),
  ];

  // Comparison-only Other path:
  // query_rank_selection --NOT_CONTAINS--> query_other -> output_other.
  // Ranked dimensions that show Other are removed from query_other's breakdown,
  // so their complement is returned as an ungrouped remainder aggregate (not a
  // true total — that is query_total below).
  const otherRemainderDimensions = getOtherRemainderDimensions(topNConfigs);
  if (useDynamicFilterBindings && otherRemainderDimensions.length > 0) {
    const remainderDimensions = new Set<RAQIV2Dimension>(otherRemainderDimensions);
    const otherBreakdownDimensions = apiBreakdown.filter(
      (dimension) => !remainderDimensions.has(dimension),
    );
    const otherBreakdownSpecs: BreakdownSpec[] = [
      ...otherBreakdownDimensions.map((dimension) =>
        dimensionToRankBreakdownSpec(dimension, { includeOtherSeries: false }),
      ),
      ...(variantFanout ? [variantFanout.breakdownSpec] : []),
    ];
    const otherQueryConfig: QueryNodeConfig = {
      metric: variantFanout?.metric ?? metric,
      breakdownSpecs: otherBreakdownSpecs.length > 0 ? otherBreakdownSpecs : undefined,
      filters,
      dynamicFilterBindings: buildDynamicOtherRankFilterBindings(topNConfigs),
    };
    nodes.push(
      {
        id: RankQueryNodeId.Other,
        type: AceNodeType.Query,
        queryConfig: otherQueryConfig,
      },
      buildOutputNode(OTHER_OUTPUT_NODE_ID, RankQueryNodeId.Other),
    );
  }

  // Optional independent total path: query_total -> output_total. Unlike
  // query_other, query_total has no rank-selection dynamic filter.
  const durationBucketBreakdowns = apiBreakdown.filter(isDurationBucketDimension);
  const nonDurationBreakdowns = apiBreakdown.filter(
    (dimension) => !isDurationBucketDimension(dimension),
  );
  if (fetchTotalSeries && nonDurationBreakdowns.length > 0) {
    const totalBreakdownSpecs =
      durationBucketBreakdowns.length > 0
        ? durationBucketBreakdowns.map((dimension) =>
            dimensionToRankBreakdownSpec(dimension, { includeOtherSeries: false }),
          )
        : undefined;
    const totalQueryConfig: RankQueryNodeConfig = {
      metric,
      limit: request.limit,
      breakdownSpecs: totalBreakdownSpecs,
      filters: toNonEmptyAceQueryFilters(scopeFilters),
    };
    nodes.push(
      {
        id: RankQueryNodeId.Total,
        type: AceNodeType.Query,
        queryConfig: totalQueryConfig,
      },
      buildOutputNode(TOTAL_OUTPUT_NODE_ID, RankQueryNodeId.Total),
    );
  }

  const graph: AceDagGraph = {
    id: `standard_rank_${metric}`,
    name: 'Standard Rank DAG',
    nodes,
  };
  const context: AceDagExecutionContext = {
    resourceType: mapChartResourceTypeToTargetResourceType(request.resource.type, AceResourceType),
    resourceId: request.resource.id.toString(),
    granularity: request.granularity,
    startTime: request.timeSpec.startTime.toISOString(),
    endTime: request.timeSpec.endTime.toISOString(),
  };

  return {
    graph,
    context,
  };
};

/**
 * Executes the rank DAG. Non-comparison runs over the request window.
 * Comparison stretches the DAG to [comparisonStart, primaryEnd], enables
 * dynamic filter bindings, then slices the combined response into primary /
 * comparison (+ totals).
 */
const executeStandardRankAceRequest = async ({
  clients,
  request,
  metric,
  apiBreakdown,
  topNConfigs,
  otherSeriesSelection,
  fetchTotalSeries,
  comparison,
  variantFanout,
}: {
  clients: RankACERequestClients;
  request: RankDagRequestSpec;
  metric: TRAQIV2APIMetric;
  apiBreakdown: readonly RAQIV2Dimension[];
  topNConfigs: readonly RankTopNConfig[];
  otherSeriesSelection: OtherSeriesSelection;
  fetchTotalSeries?: boolean;
  comparison?: ComparisonRangeSpec;
  variantFanout?: RankedVariantFanout;
}): Promise<RAQIV2QueryResponses> => {
  const optionalTotalOptions = {
    optionalNodeIds: OPTIONAL_TOTAL_NODE_IDS,
    onOptionalNodeFailure: clients.onPartialFailure,
  };
  if (comparison === undefined) {
    return makeACERequest(
      clients,
      buildStandardRankDagRequest({
        request,
        metric,
        apiBreakdown,
        topNConfigs,
        otherSeriesSelection,
        fetchTotalSeries,
        variantFanout,
      }),
      {
        executionErrorSource: variantFanout ? 'variant-fanout' : 'rank',
        ...optionalTotalOptions,
      },
    );
  }

  const { comparisonStartDate, comparisonEndDate } = getComparisonRange(
    request.timeSpec,
    comparison.granularity,
    comparison.relativeOffset,
    comparison.customStartDate,
  );
  const combined = await makeACERequest(
    clients,
    buildStandardRankDagRequest({
      request: {
        ...request,
        timeSpec: {
          ...request.timeSpec,
          startTime: comparisonStartDate,
          endTime: request.timeSpec.endTime,
        },
      },
      metric,
      apiBreakdown,
      topNConfigs,
      otherSeriesSelection,
      fetchTotalSeries,
      useDynamicFilterBindings: topNConfigs.length > 0,
      variantFanout,
    }),
    {
      executionErrorSource: variantFanout ? 'variant-fanout' : 'rank',
      adaptResult: adaptStandardRankDagResponseToRAQIV2Result(
        getOtherRemainderDimensions(topNConfigs),
      ),
      ...optionalTotalOptions,
    },
  );

  return {
    response: combined.response
      ? sliceRAQIV2QueryResultByTimeRange(
          combined.response,
          request.timeSpec.startTime,
          request.timeSpec.endTime,
        )
      : null,
    comparisonResponse: combined.response
      ? sliceRAQIV2QueryResultByTimeRange(combined.response, comparisonStartDate, comparisonEndDate)
      : undefined,
    totalSeriesResponse: combined.totalSeriesResponse
      ? sliceRAQIV2QueryResultByTimeRange(
          combined.totalSeriesResponse,
          request.timeSpec.startTime,
          request.timeSpec.endTime,
        )
      : undefined,
    totalSeriesComparisonResponse: combined.totalSeriesResponse
      ? sliceRAQIV2QueryResultByTimeRange(
          combined.totalSeriesResponse,
          comparisonStartDate,
          comparisonEndDate,
        )
      : undefined,
  };
};

/**
 * Attempts the ACE TopN / rank path for a standard metric request.
 * Returns `null` when ineligible so the caller can use the legacy FE TopN path.
 */
const makeTopNRankAceRequest = async ({
  clients,
  request,
  metric,
  apiBreakdown,
  topNBreakdownConfigs,
  variantFanout,
  otherSeriesSelection,
  fetchTotalSeries,
  comparison,
  useFullPrimaryRankWindow,
  legacyOnlyFeatures,
}: MakeTopNRankAceRequestParams): Promise<RAQIV2QueryResponses | null> => {
  const comparisonRankWindow =
    comparison === undefined
      ? undefined
      : getComparisonRankWindow(request, useFullPrimaryRankWindow);
  const aceTopNConfigs = topNBreakdownConfigs.map((config) => {
    const aceConfig = topNPseudoDimensionToAceConfig(config);
    return {
      ...aceConfig,
      orderTimeRange: useFullPrimaryRankWindow
        ? comparisonRankWindow
        : (aceConfig.orderTimeRange ?? comparisonRankWindow),
    };
  });
  const { dimensions: otherSeriesDimensions, selectionFilters } = otherSeriesSelection;
  // DEPRECATED(DSA-6561): request shapes only the legacy FE TopN path handles,
  // together with the caller's `legacyOnlyFeatures`. Remove a rule once ACE
  // covers it, and delete the legacy path when none remain.
  const legacyOnlyRules = {
    ...legacyOnlyFeatures,
    // ACE rejects a limit combined with an explicit Other-series request
    // (`DagValidation.ValidateNodeConfig` in analytics-composition-engine).
    // A combined comparison can cap the combined response before slicing.
    // Separate comparisons need to cap each window independently.
    hasLegacyOnlyLimit:
      request.limit != null &&
      (comparison?.mode === FetchComparisonSeriesMode.Separate ||
        otherSeriesDimensions.length > 0 ||
        aceTopNConfigs.some((config) => config.includeOtherSeries)),
    // The comparison DAG slices one query over the combined span, which would
    // merge both periods into a cumulative window's single aggregate point.
    hasCumulativeComparison:
      comparison !== undefined && isCumulativeComparison(request.granularity, comparison),
    // ACE builds Other by dropping the selection, and rejects Other without
    // one. An empty selection still has a complement (every value is Other),
    // which the legacy NOT_CONTAINS companion query returns.
    hasEmptyOtherSeriesSelection: selectionFilters.some((filter) => filter.values.length === 0),
  };
  const canUseAceRankBreakdownSpec =
    (aceTopNConfigs.length > 0 || otherSeriesDimensions.length > 0) &&
    (comparison === undefined ||
      // DEPRECATED(DSA-6561): a combined query cannot rank over the exact primary
      // window unless every rank has an explicit ordering window.
      aceTopNConfigs.every((config) => config.orderTimeRange !== undefined)) &&
    !Object.values(legacyOnlyRules).some(Boolean) &&
    (variantFanout === undefined || aceTopNConfigs.length > 0);

  if (!canUseAceRankBreakdownSpec) {
    return null;
  }

  const rankApiBreakdown = [...apiBreakdown, ...aceTopNConfigs.map((config) => config.dimension)];

  return executeStandardRankAceRequest({
    clients,
    request,
    metric,
    apiBreakdown: rankApiBreakdown,
    topNConfigs: aceTopNConfigs,
    otherSeriesSelection,
    fetchTotalSeries,
    comparison,
    variantFanout,
  });
};

export default makeTopNRankAceRequest;
