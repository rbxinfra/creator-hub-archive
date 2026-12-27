import { useCallback, useMemo } from 'react';
import { RAQIV2Dimension, RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { mappedAnalyticsQueryResultToGenericChartState } from '@modules/experience-analytics-shared/hooks/analyticsQueryResultAdapters';
import type { AnalyticsQueryExecutionContext } from '@modules/experience-analytics-shared/hooks/analyticsQueryTypes';
import { makeAnalyticsDomainRequest } from '@modules/experience-analytics-shared/hooks/makeAnalyticsDomainRequest';
import settleMappedAnalyticsRequests from '@modules/experience-analytics-shared/hooks/settleMappedAnalyticsRequests';
import singleToMappedRequest from '@modules/experience-analytics-shared/hooks/singleToMappedRequest';
import useAnalyticsDomainRequestPath from '@modules/experience-analytics-shared/hooks/useAnalyticsDomainRequestPath';
import type { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useMappedAnalyticsQuery from '@modules/experience-analytics-shared/hooks/useMappedAnalyticsQuery';
import useMappedApiRequest from '@modules/experience-analytics-shared/hooks/useMappedApiRequest';
import makeRAQIV2Request from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';
import type {
  ValidExperimentVariantBase,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';
import type getExperimentTimeSpec from '../../utils/experimentTimeSpec';
import { buildResultsBasedResponseForMetric } from '../utils/resultsBasedResponse';
import type { ResultsMetric } from '../utils/resultsMetric';
import { builtInRaqiResultsMetric, resultsMetricQueryMetric } from '../utils/resultsMetric';
import { isRetentionResultLikelyBlank } from '../utils/retentionBlank';
const ExperimentMetricsQueryKeyRoot = ['analytics', 'experiment-metrics', 1] as const;
const snapshotExperimentResults = (results: ValidExperimentVariantsResults | undefined) =>
  results
    ? {
        resultsTime: results.resultsTime,
        variantResults: Array.from(
          results.variantResults,
          ([id, values]) => [id, Array.from(values)] as const,
        ),
      }
    : null;
const restoreExperimentResults = (
  snapshot: ReturnType<typeof snapshotExperimentResults>,
): ValidExperimentVariantsResults | undefined =>
  snapshot
    ? {
        resultsTime: snapshot.resultsTime,
        variantResults: new Map(
          snapshot.variantResults.map(([id, values]) => [id, new Map(values)]),
        ),
      }
    : undefined;

type ExperimentMetricsQueryOptions = {
  resource: ReturnType<typeof useUniverseResource>;
  timeSpec: ReturnType<typeof getExperimentTimeSpec>;
  experimentId: string;
  isD1RetentionLikelyToBeBlank: boolean;
  isD7RetentionLikelyToBeBlank: boolean;
  isEhdResultsFlagReady: boolean;
  isEarlyHarmAnalysisPeriod: boolean;
  isMetricsV2Enabled: boolean;
  orderedVariants: ValidExperimentVariantBase[];
  metricsByKey: ReadonlyMap<string, ResultsMetric>;
  experimentVariantsResults: ValidExperimentVariantsResults | undefined;
  goalMetricKeys: readonly string[];
  learningMetricKeys: readonly string[];
  enabled: boolean;
};
const useExperimentMetricsQuery = ({
  resource,
  timeSpec,
  experimentId,
  isD1RetentionLikelyToBeBlank,
  isD7RetentionLikelyToBeBlank,
  isEhdResultsFlagReady,
  isEarlyHarmAnalysisPeriod,
  isMetricsV2Enabled,
  orderedVariants,
  metricsByKey,
  experimentVariantsResults,
  goalMetricKeys,
  learningMetricKeys,
  enabled,
}: ExperimentMetricsQueryOptions) => {
  const path = useAnalyticsDomainRequestPath();
  const { client: raqiClient } = useRAQIV2Client(path === 'query');
  const metricsQueryInput = useMemo(
    () => ({
      resource,
      timeSpec,
      experimentId,
      isD1RetentionLikelyToBeBlank,
      isD7RetentionLikelyToBeBlank,
      isEhdResultsFlagReady,
      isEarlyHarmAnalysisPeriod,
      isMetricsV2Enabled,
      orderedVariants,
      metricDescriptors: Array.from(metricsByKey),
      // Batch results arrive independently and must not restart pending RAQI requests.
      resultsSnapshot: isEarlyHarmAnalysisPeriod
        ? snapshotExperimentResults(experimentVariantsResults)
        : null,
    }),
    [
      resource,
      timeSpec,
      experimentId,
      isD1RetentionLikelyToBeBlank,
      isD7RetentionLikelyToBeBlank,
      isEhdResultsFlagReady,
      isEarlyHarmAnalysisPeriod,
      isMetricsV2Enabled,
      orderedVariants,
      metricsByKey,
      experimentVariantsResults,
    ],
  );
  const fetchMetric = useCallback(
    async (
      input: typeof metricsQueryInput,
      key: string,
      metricDescriptorsByKey: ReadonlyMap<string, ResultsMetric>,
      resultsFromInput: ValidExperimentVariantsResults | undefined,
      context?: AnalyticsQueryExecutionContext,
    ) => {
      const resultsMetric = metricDescriptorsByKey.get(key);
      if (!resultsMetric || !input.isEhdResultsFlagReady) {
        return { response: null };
      }

      // During the early-harm period, built-in metrics come from the results
      // API (not RAQI). Custom metrics have no early-harm support, so they
      // render as unavailable: a null response yields an N/A row that the
      // table greys out (matching built-in metrics absent from the EHD data).
      if (input.isEarlyHarmAnalysisPeriod) {
        return resultsMetric.type === 'builtIn'
          ? buildResultsBasedResponseForMetric(
              resultsMetric.metric,
              resultsFromInput,
              input.orderedVariants,
            )
          : { response: null };
      }

      // Custom metrics are filtered by the ExperimentMetricKey dimension
      // (the `id:version` key) in addition to the experiment id, and — since
      // a user filter requires its corresponding breakdown — must ALSO break
      // down by ExperimentMetricKey (the gateway rejects the query otherwise).
      const filter =
        resultsMetric.type === 'custom'
          ? [
              { dimension: RAQIV2Dimension.Experiment, values: [input.experimentId] },
              {
                dimension: RAQIV2Dimension.ExperimentMetricKey,
                values: [resultsMetric.experimentMetricKey],
              },
            ]
          : [{ dimension: RAQIV2Dimension.Experiment, values: [input.experimentId] }];
      // Built-ins whose CI comes from RAQI query their V2 result metric
      // broken down by MetricResultType, so the value (Mean) and the CI bounds
      // come from the same RAQI response. That is every built-in when the V2
      // metrics flag is on, and only the ads metrics (which have no results-API
      // data) when it is off.
      const builtInRaqiMetric =
        resultsMetric.type === 'builtIn'
          ? builtInRaqiResultsMetric(resultsMetric.metric, input.isMetricsV2Enabled)
          : undefined;
      let breakdown: RAQIV2Dimension[];
      if (resultsMetric.type === 'custom') {
        breakdown = [
          RAQIV2Dimension.ExperimentMetricKey,
          RAQIV2Dimension.ExperimentVariant,
          RAQIV2Dimension.MetricResultType,
        ];
      } else if (builtInRaqiMetric) {
        breakdown = [RAQIV2Dimension.ExperimentVariant, RAQIV2Dimension.MetricResultType];
      } else {
        breakdown = [RAQIV2Dimension.ExperimentVariant];
      }
      const raqiMetric =
        builtInRaqiMetric ?? resultsMetricQueryMetric(resultsMetric, input.isMetricsV2Enabled);

      const request = {
        resource: input.resource,
        metric: raqiMetric,
        granularity: RAQIV2MetricGranularity.None,
        breakdown,
        filter,
        timeSpec: input.timeSpec,
      };
      const response = context
        ? await makeAnalyticsDomainRequest(request, raqiClient, undefined, context)
        : await makeRAQIV2Request(request, raqiClient);

      if (
        isRetentionResultLikelyBlank({
          resultsMetric,
          response,
          isD1RetentionLikelyToBeBlank: input.isD1RetentionLikelyToBeBlank,
          isD7RetentionLikelyToBeBlank: input.isD7RetentionLikelyToBeBlank,
        })
      ) {
        return { response: null };
      }

      return response;
    },
    [raqiClient],
  );
  const execute = useCallback(
    (
      input: typeof metricsQueryInput,
      keys: readonly string[],
      context: AnalyticsQueryExecutionContext,
    ) => {
      const descriptors = new Map(input.metricDescriptors);
      const results = restoreExperimentResults(input.resultsSnapshot);
      return settleMappedAnalyticsRequests(
        keys,
        (key) => fetchMetric(input, key, descriptors, results, context),
        context,
      );
    },
    [fetchMetric],
  );
  const legacyRequest = useMemo(
    () =>
      singleToMappedRequest((key: string) =>
        fetchMetric(metricsQueryInput, key, metricsByKey, experimentVariantsResults),
      ),
    [fetchMetric, metricsQueryInput, metricsByKey, experimentVariantsResults],
  );
  const legacyEnabled = enabled && path === 'legacy';
  // The legacy request effect treats a new ID array as a reason to retry failed metrics.
  const goalIds = useMemo(() => [...goalMetricKeys], [goalMetricKeys]);
  const learningIds = useMemo(() => [...learningMetricKeys], [learningMetricKeys]);
  const legacyGoals = useMappedApiRequest(goalIds, legacyRequest, legacyEnabled);
  const legacyLearning = useMappedApiRequest(learningIds, legacyRequest, legacyEnabled);
  const metricsQueryDefinition = useMemo(
    () => ({ keyRoot: ExperimentMetricsQueryKeyRoot, execute }),
    [execute],
  );
  const goalMetricsQuery = useMappedAnalyticsQuery({
    definition: metricsQueryDefinition,
    input: metricsQueryInput,
    ids: goalMetricKeys,
    enabled: enabled && path === 'query',
  });
  const learningMetricsQuery = useMappedAnalyticsQuery({
    definition: metricsQueryDefinition,
    input: metricsQueryInput,
    ids: learningMetricKeys,
    enabled: enabled && path === 'query',
  });
  return {
    goalMetricsQuery: path === 'query' ? goalMetricsQuery : undefined,
    learningMetricsQuery: path === 'query' ? learningMetricsQuery : undefined,
    goalMetricState:
      path === 'query'
        ? mappedAnalyticsQueryResultToGenericChartState(goalMetricsQuery)
        : legacyGoals,
    learningMetricState:
      path === 'query'
        ? mappedAnalyticsQueryResultToGenericChartState(learningMetricsQuery)
        : legacyLearning,
    responsesByGoalMetric: path === 'query' ? goalMetricsQuery.data : legacyGoals.data,
    responsesByLearningMetric: path === 'query' ? learningMetricsQuery.data : legacyLearning.data,
  };
};
export default useExperimentMetricsQuery;
