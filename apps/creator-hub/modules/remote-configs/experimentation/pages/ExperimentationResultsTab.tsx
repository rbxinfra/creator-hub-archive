import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { startOfToday, subDays } from '@rbx/core';
import {
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-hub-analytics-config';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { CircularProgress, Grid } from '@rbx/ui';
import {
  isEhdResultsEnabled as isEhdResultsEnabledFlag,
  isExperimentLiftChartEnabled as isExperimentLiftChartEnabledFlag,
  isExperimentSignificanceCaasEnabled as isExperimentSignificanceCaasEnabledFlag,
  isExperimentMetricsV2Enabled as isExperimentMetricsV2EnabledFlag,
  isExperimentSampleSizeEnabled as isExperimentSampleSizeEnabledFlag,
  isExperimentSegmentationEnabled as isExperimentSegmentationEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { isNonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useMappedApiRequest from '@modules/experience-analytics-shared/hooks/useMappedApiRequest';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import makeRAQIV2Request from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';
import { isRAQIV2LoadingException } from '@modules/experience-analytics-shared/utils/RAQIV2InternalException';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  ExperimentMetric,
  ExperimentState,
  ExperimentResultsSource,
} from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperimentVariantBase,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';
import TargetingCriteriaChips from '../../components/TargetingCriteriaChips';
import { getExperimentStartedTime, hasExperimentStarted } from '../../utils/experimentProperties';
import {
  apiRpnTokensToRpnRuleTokens,
  hasTargetingCriteriaTokens,
} from '../../utils/experimentTargetingTransforms';
import getExperimentTimeSpec from '../../utils/experimentTimeSpec';
import { getRpnTokenChipSegments } from '../../utils/getRpnTokenChipSegments';
import { evaluateBannerRules, resultsTabRules } from '../banners/bannerRules';
import BannerStack from '../banners/BannerStack';
import useResultsBannerFacts from '../banners/useResultsBannerFacts';
import EmptyExperimentResultsCard from '../components/EmptyExperimentResultsCard';
import ExperimentLiftChart from '../components/ExperimentLiftChart';
import ExperimentMetricsResultChart from '../components/ExperimentMetricsResultChart';
import ExperimentMetricsResultTable from '../components/ExperimentMetricsResultTable';
import ExperimentStartedTime from '../components/ExperimentStartedTime';
import useExperiment from '../hooks/useExperiment';
import useExperimentSignificance from '../hooks/useExperimentSignificance';
import useExperimentSRMDetected from '../hooks/useExperimentSRMDetected';
import useExperimentVariantsResults from '../hooks/useExperimentVariantsResults';
import type { ResultsMetric } from '../utils/resultsMetric';
import {
  builtInRaqiResultsMetric,
  resultsMetricExperimentMetricKey,
  resultsMetricKey,
  resultsMetricQueryMetric,
  toResultsMetrics,
} from '../utils/resultsMetric';
import {
  EXPERIMENT_SAMPLE_SIZE_KEY,
  parseVariantSampleSizes,
  resultsMetricSampleSizeMetric,
  totalSampleSize,
} from '../utils/sampleSize';

const emptyArray: never[] = [];

// Build a RAQI response from experimentVariantsResults to bypass RAQI
const buildResultsBasedResponseForMetric = (
  metric: ExperimentMetric,
  experimentVariantsResults: ValidExperimentVariantsResults | undefined,
  orderedVariants: ReadonlyArray<ValidExperimentVariantBase>,
) => {
  const variantResults = experimentVariantsResults?.variantResults;
  if (!variantResults) {
    return { response: null };
  }

  let controlMean: number | undefined;
  variantResults.forEach((metricResults) => {
    const forMetric = metricResults.get(metric);
    if (forMetric && controlMean === undefined) {
      controlMean = forMetric.controlMean;
    }
  });

  if (controlMean === undefined) {
    return { response: null };
  }

  const values = orderedVariants.map((variant) => {
    const metricResult = variantResults.get(variant.variantId)?.get(metric);
    const value = variant.isBaseline ? controlMean : metricResult?.treatmentMean;
    return {
      breakdownValue: [{ dimension: RAQIV2Dimension.ExperimentVariant, value: variant.label }],
      dataPoints: [{ value }],
    };
  });

  return { response: { values } };
};

type ExperimentationResultsTabProps = {
  experimentId: string;
};

const ExperimentationResultsTab: FC<ExperimentationResultsTabProps> = ({ experimentId }) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { client: raqiClient } = useRAQIV2Client(false);
  const resource = useUniverseResource();
  const { ready: isEhdResultsFlagReady, value: isEhdResultsFlagValue } =
    useFlag(isEhdResultsEnabledFlag);
  const isEhdResultsEnabled = isEhdResultsFlagReady && (isEhdResultsFlagValue ?? false);
  const {
    ready: isExperimentationSegmentationEnabledFlagReady,
    value: isExperimentationSegmentationEnabledFlagValue,
  } = useFlag(isExperimentSegmentationEnabledFlag);
  const isExperimentSegmentationEnabled =
    isExperimentationSegmentationEnabledFlagReady &&
    (isExperimentationSegmentationEnabledFlagValue ?? false);
  const { ready: isMetricsV2FlagReady, value: isMetricsV2FlagValue } = useFlag(
    isExperimentMetricsV2EnabledFlag,
  );
  const isMetricsV2Enabled = isMetricsV2FlagReady && (isMetricsV2FlagValue ?? false);
  const { ready: isLiftChartFlagReady, value: isLiftChartFlagValue } = useFlag(
    isExperimentLiftChartEnabledFlag,
  );
  const isLiftChartEnabled = isLiftChartFlagReady && (isLiftChartFlagValue ?? false);
  const { ready: isSignificanceFlagReady, value: isSignificanceFlagValue } = useFlag(
    isExperimentSignificanceCaasEnabledFlag,
  );
  const isExperimentSignificanceCaasEnabled =
    isSignificanceFlagReady && (isSignificanceFlagValue ?? false);
  const { ready: isSampleSizeFlagReady, value: isSampleSizeFlagValue } = useFlag(
    isExperimentSampleSizeEnabledFlag,
  );
  const isSampleSizeFlagEnabled = isSampleSizeFlagReady && (isSampleSizeFlagValue ?? false);
  const { experiment, isDataLoading: isExperimentLoading } = useExperiment({
    experimentId,
  });
  const startedTime = experiment ? getExperimentStartedTime(experiment) : undefined;
  const isEarlyHarmAnalysisPeriod = isEhdResultsEnabled && !!experiment?.isEarlyHarmAnalysisPeriod;

  // Disable metric requests if EHD period and flag is not ready
  const areMetricRequestsEnabled = !experiment?.isEarlyHarmAnalysisPeriod || isEhdResultsFlagReady;
  // RAQI requests also wait for the V2 metrics flag, so the metric to query is
  // decided once instead of refetching when the flag resolves.
  const areRaqiRequestsEnabled = areMetricRequestsEnabled && isMetricsV2FlagReady;
  const {
    experimentVariantsResults,
    resultsSource,
    isLoading: isLoadingExperimentVariantsResults,
  } = useExperimentVariantsResults({
    experimentId,
    resultsSource: isEarlyHarmAnalysisPeriod
      ? ExperimentResultsSource.Ehd
      : ExperimentResultsSource.Batch,
    fallbackResultsSource: isEhdResultsEnabled ? ExperimentResultsSource.Ehd : undefined,
    disabled:
      !isEhdResultsFlagReady ||
      isExperimentLoading ||
      experiment == null ||
      !areMetricRequestsEnabled,
  });

  const {
    orderedVariants,
    goalResultsMetrics,
    learningResultsMetrics,
    goalMetricKeys,
    learningMetricKeys,
    metricsByKey,
    timeSpec,
  } = useMemo(() => {
    const variants = experiment?.variants ?? emptyArray;
    // Prefer the ordered (built-in + custom interleaved) lists from the
    // metricConfiguration read; fall back to the legacy built-in-only lists.
    const goalMetrics = toResultsMetrics(
      experiment?.orderedGoalMetrics,
      experiment?.goalMetrics ?? emptyArray,
    );
    const learningMetrics = toResultsMetrics(
      experiment?.orderedLearningMetrics,
      experiment?.learningMetrics ?? emptyArray,
    );

    const byKey = new Map<string, ResultsMetric>();
    [...goalMetrics, ...learningMetrics].forEach((metric) => {
      byKey.set(resultsMetricKey(metric), metric);
    });

    return {
      orderedVariants: variants.slice().sort((a) => (a.isBaseline ? -1 : 0)),
      goalResultsMetrics: goalMetrics,
      learningResultsMetrics: learningMetrics,
      goalMetricKeys: goalMetrics.map(resultsMetricKey),
      learningMetricKeys: learningMetrics.map(resultsMetricKey),
      metricsByKey: byKey,
      timeSpec: getExperimentTimeSpec(experiment),
    };
  }, [experiment]);

  const isD7RetentionLikelyToBeBlank = useMemo(() => {
    const sevenDaysAgo = subDays(startOfToday(), 8);
    return experiment?.state === ExperimentState.Running && experiment.startedTime >= sevenDaysAgo;
  }, [experiment]);

  const isD1RetentionLikelyToBeBlank = useMemo(() => {
    const oneDayAgo = subDays(startOfToday(), 2);
    return experiment?.state === ExperimentState.Running && experiment.startedTime >= oneDayAgo;
  }, [experiment]);

  const makeRequestsForMetrics = useCallback(
    async (keys: string[]) => {
      const responses = await Promise.all(
        keys.map(async (key) => {
          const resultsMetric = metricsByKey.get(key);
          if (!resultsMetric || !isEhdResultsFlagReady) {
            return {
              key,
              response: {
                response: null,
              },
            };
          }

          // During the early-harm period, built-in metrics come from the results
          // API (not RAQI). Custom metrics have no early-harm support, so they
          // render as unavailable: a null response yields an N/A row that the
          // table greys out (matching built-in metrics absent from the EHD data).
          if (isEarlyHarmAnalysisPeriod) {
            return {
              key,
              response:
                resultsMetric.type === 'builtIn'
                  ? buildResultsBasedResponseForMetric(
                      resultsMetric.metric,
                      experimentVariantsResults,
                      orderedVariants,
                    )
                  : { response: null },
            };
          }

          // Custom metrics are filtered by the ExperimentMetricKey dimension
          // (the `id:version` key) in addition to the experiment id, and — since
          // a user filter requires its corresponding breakdown — must ALSO break
          // down by ExperimentMetricKey (the gateway rejects the query otherwise).
          const filter =
            resultsMetric.type === 'custom'
              ? [
                  { dimension: RAQIV2Dimension.Experiment, values: [experimentId] },
                  {
                    dimension: RAQIV2Dimension.ExperimentMetricKey,
                    values: [resultsMetric.experimentMetricKey],
                  },
                ]
              : [{ dimension: RAQIV2Dimension.Experiment, values: [experimentId] }];
          // Built-ins whose CI comes from RAQI query their V2 result metric
          // broken down by MetricResultType, so the value (Mean) and the CI bounds
          // come from the same RAQI response. That is every built-in when the V2
          // metrics flag is on, and only the ads metrics (which have no results-API
          // data) when it is off.
          const builtInRaqiMetric =
            resultsMetric.type === 'builtIn'
              ? builtInRaqiResultsMetric(resultsMetric.metric, isMetricsV2Enabled)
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
            builtInRaqiMetric ?? resultsMetricQueryMetric(resultsMetric, isMetricsV2Enabled);

          const response = await makeRAQIV2Request(
            {
              resource,
              metric: raqiMetric,
              granularity: RAQIV2MetricGranularity.None,
              breakdown,
              filter,
              timeSpec,
            },
            raqiClient,
          );

          // For built-in D1/D7 retention, display N/A instead of 0% if the
          // experiment started within the last 1/7 days. The IXP response may
          // return 0 in this scenario, so we check for that here. If all
          // returned data points are 0, treat the result as null to represent N/A.
          if (
            resultsMetric.type === 'builtIn' &&
            (resultsMetric.metric === ExperimentMetric.Day7Retention ||
              resultsMetric.metric === ExperimentMetric.Day1Retention)
          ) {
            const areDataPointsZero = response.response?.values?.every(
              (v) => v.dataPoints?.length === 1 && v.dataPoints[0].value === 0,
            );

            if (areDataPointsZero) {
              if (
                resultsMetric.metric === ExperimentMetric.Day7Retention &&
                isD7RetentionLikelyToBeBlank
              ) {
                return {
                  key,
                  response: {
                    response: null,
                  },
                };
              }

              if (
                resultsMetric.metric === ExperimentMetric.Day1Retention &&
                isD1RetentionLikelyToBeBlank
              ) {
                return {
                  key,
                  response: {
                    response: null,
                  },
                };
              }
            }
          }

          return {
            key,
            response,
          };
        }),
      );
      return new Map(responses.map(({ key, response }) => [key, response]));
    },
    [
      experimentId,
      experimentVariantsResults,
      isD1RetentionLikelyToBeBlank,
      isD7RetentionLikelyToBeBlank,
      isEarlyHarmAnalysisPeriod,
      isEhdResultsFlagReady,
      isMetricsV2Enabled,
      metricsByKey,
      orderedVariants,
      raqiClient,
      resource,
      timeSpec,
    ],
  );

  const { data: responsesByGoalMetric, ...goalMetricState } = useMappedApiRequest(
    goalMetricKeys,
    makeRequestsForMetrics,
    areRaqiRequestsEnabled,
  );

  const { data: responsesByLearningMetric, ...learningMetricState } = useMappedApiRequest(
    learningMetricKeys,
    makeRequestsForMetrics,
    areRaqiRequestsEnabled,
  );

  // Deduplicate the goal + learning metrics by stable key for the chart selector.
  const availableMetricOptions: ResultsMetric[] = useMemo(() => {
    const seen = new Set<string>();
    const options: ResultsMetric[] = [];
    [...goalResultsMetrics, ...learningResultsMetrics].forEach((metric) => {
      const key = resultsMetricKey(metric);
      if (!seen.has(key)) {
        seen.add(key);
        options.push(metric);
      }
    });
    return options;
  }, [goalResultsMetrics, learningResultsMetrics]);

  // Sample sizes: the experiment's per-variant enrolled users, and for each metric
  // that has one, the users its own result is based on. Early-harm results come
  // from the results API (not RAQI), so they carry no sample sizes.
  const isSampleSizeEnabled = isSampleSizeFlagEnabled && !isEarlyHarmAnalysisPeriod;
  const sampleSizeKeys = useMemo(
    () =>
      isSampleSizeEnabled
        ? [
            EXPERIMENT_SAMPLE_SIZE_KEY,
            ...availableMetricOptions
              .filter((metric) => resultsMetricSampleSizeMetric(metric) !== undefined)
              .map(resultsMetricKey),
          ]
        : emptyArray,
    [availableMetricOptions, isSampleSizeEnabled],
  );

  const makeSampleSizeRequests = useCallback(
    async (keys: string[]) => {
      const responses = await Promise.all(
        keys.map(async (key) => {
          const resultsMetric = metricsByKey.get(key);
          const experimentFilter = {
            dimension: RAQIV2Dimension.Experiment,
            values: [experimentId],
          };
          let query: {
            metric: NonNullable<ReturnType<typeof resultsMetricSampleSizeMetric>>;
            breakdown: RAQIV2Dimension[];
            filter: Array<{ dimension: RAQIV2Dimension; values: string[] }>;
          } | null = null;
          if (key === EXPERIMENT_SAMPLE_SIZE_KEY) {
            // One count per variant, including the control.
            query = {
              metric: RAQIV2Metric.ExperimentSampleSize,
              breakdown: [RAQIV2Dimension.ExperimentVariant],
              filter: [experimentFilter],
            };
          } else if (resultsMetric) {
            const metric = resultsMetricSampleSizeMetric(resultsMetric);
            const experimentMetricKey = resultsMetricExperimentMetricKey(resultsMetric);
            if (metric) {
              // A metric's own count is per variant: the users that variant's result for the
              // metric is based on. A custom metric is filtered by its ExperimentMetricKey,
              // which also requires the breakdown.
              query =
                experimentMetricKey === undefined
                  ? {
                      metric,
                      breakdown: [RAQIV2Dimension.ExperimentVariant],
                      filter: [experimentFilter],
                    }
                  : {
                      metric,
                      breakdown: [
                        RAQIV2Dimension.ExperimentVariant,
                        RAQIV2Dimension.ExperimentMetricKey,
                      ],
                      filter: [
                        experimentFilter,
                        {
                          dimension: RAQIV2Dimension.ExperimentMetricKey,
                          values: [experimentMetricKey],
                        },
                      ],
                    };
            }
          }
          if (!query) {
            return { key, response: { response: null } };
          }

          try {
            const response = await makeRAQIV2Request(
              {
                resource,
                ...query,
                granularity: RAQIV2MetricGranularity.None,
                timeSpec,
              },
              raqiClient,
            );
            return { key, response };
          } catch (e) {
            if (isRAQIV2LoadingException(e)) {
              throw e;
            }
            // Sample sizes are supplementary: a failed request hides that count
            // instead of failing the results.
            return { key, response: { response: null } };
          }
        }),
      );
      return new Map(responses.map(({ key, response }) => [key, response]));
    },
    [experimentId, metricsByKey, raqiClient, resource, timeSpec],
  );

  // Wait for the experiment (its time range and metrics) and for the same flags the metric
  // requests wait on. `areRaqiRequestsEnabled` also holds back an early-harm experiment until
  // the EHD results flag is ready, so one never sends a query that is later skipped. Without
  // this, the experiment total would go out against an empty time range before the experiment
  // loads, then be discarded and refetched once `makeSampleSizeRequests` changes.
  const areSampleSizeRequestsEnabled =
    isSampleSizeFlagReady && experiment != null && areRaqiRequestsEnabled;
  const { data: sampleSizeResponses } = useMappedApiRequest(
    sampleSizeKeys,
    makeSampleSizeRequests,
    areSampleSizeRequestsEnabled,
  );

  const variantSampleSizes = useMemo(
    () =>
      isSampleSizeEnabled
        ? parseVariantSampleSizes(sampleSizeResponses.get(EXPERIMENT_SAMPLE_SIZE_KEY))
        : undefined,
    [isSampleSizeEnabled, sampleSizeResponses],
  );

  // Each metric's sample size by variant label: the users that variant's result for the
  // metric is based on, which is fewer than the variant's enrolled users for a metric over
  // a subset of users (ARPPU counts only paying users).
  const metricVariantSampleSizes = useMemo(() => {
    const sampleSizes = new Map<string, Map<string, number>>();
    if (!isSampleSizeEnabled) {
      return sampleSizes;
    }
    availableMetricOptions.forEach((metric) => {
      const key = resultsMetricKey(metric);
      const variantSizes = parseVariantSampleSizes(
        sampleSizeResponses.get(key),
        resultsMetricExperimentMetricKey(metric),
      );
      if (variantSizes.size > 0) {
        sampleSizes.set(key, variantSizes);
      }
    });
    return sampleSizes;
  }, [availableMetricOptions, isSampleSizeEnabled, sampleSizeResponses]);

  // The total across variants of each metric, shown on the metric's row.
  const metricSampleSizes = useMemo(() => {
    const sampleSizes = new Map<string, number>();
    metricVariantSampleSizes.forEach((variantSizes, key) => {
      const total = totalSampleSize(variantSizes);
      if (total !== undefined) {
        sampleSizes.set(key, total);
      }
    });
    return sampleSizes;
  }, [metricVariantSampleSizes]);

  const chartTimeSpec = useMemo(() => {
    const resultsTime = experimentVariantsResults?.resultsTime;
    if (!resultsTime || resultsTime.getTime() >= timeSpec.endTime.getTime()) {
      return timeSpec;
    }

    return {
      ...timeSpec,
      endTime: resultsTime,
    };
  }, [experimentVariantsResults?.resultsTime, timeSpec]);

  const { isSRMDetected, isLoading: isSRMLoading } = useExperimentSRMDetected(experimentId);

  const caasSignificance = useExperimentSignificance(experiment);
  const bannerInputs = useResultsBannerFacts({
    experimentId,
    experiment,
    experimentVariantsResults,
    resultsSource,
    caasSignificance,
  });
  const banners = useMemo(
    () => (bannerInputs ? evaluateBannerRules(resultsTabRules, bannerInputs.facts) : []),
    [bannerInputs],
  );

  const targetingSegments = useMemo(() => {
    if (!isExperimentSegmentationEnabled) {
      return null;
    }

    const targetingCriteria = experiment?.targetingCriteria;
    if (!targetingCriteria || !hasTargetingCriteriaTokens(targetingCriteria)) {
      return null;
    }

    const tokens = apiRpnTokensToRpnRuleTokens(targetingCriteria.rule?.tokens ?? []);
    return getRpnTokenChipSegments(tokens, translationDependencies);
  }, [experiment, translationDependencies, isExperimentSegmentationEnabled]);

  if (isExperimentLoading || isLoadingExperimentVariantsResults || isSRMLoading) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }

  if (experiment && !hasExperimentStarted(experiment.state)) {
    return (
      <Grid container item display='flex' flexDirection='column'>
        <EmptyExperimentResultsCard experiment={experiment} />
      </Grid>
    );
  }

  return (
    <Grid container item XSmall={12} gap='40px'>
      {bannerInputs && <BannerStack banners={banners} context={bannerInputs.context} />}
      {startedTime && (
        <div className='width-full'>
          <ExperimentStartedTime startedTime={startedTime} withDate />
        </div>
      )}
      {isExperimentSegmentationEnabled && (
        <div className='flex flex-col gap-small width-full'>
          {targetingSegments && (
            <>
              <div className='text-heading-small'>
                {translate(
                  translationKey(
                    'Label.Targeting',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
              </div>
              <TargetingCriteriaChips segments={targetingSegments} />
            </>
          )}
        </div>
      )}
      <ExperimentMetricsResultTable
        orderedExperimentVariants={orderedVariants}
        state={goalMetricState}
        titleKey={translationKey(
          'Title.GoalMetrics',
          TranslationNamespace.UniverseConfigAndExperimentation,
        )}
        tooltipKey={translationKey(
          'Description.ExperimentResultTable.Metrics',
          TranslationNamespace.UniverseConfigAndExperimentation,
        )}
        raqiResponseByMetric={responsesByGoalMetric}
        metricsByKey={metricsByKey}
        experimentVariantsResults={experimentVariantsResults}
        resultsSource={resultsSource}
        showResultsUpdatedAt={!isSRMDetected}
        isSRMDetected={isSRMDetected}
        isEarlyHarmAnalysisPeriod={isEarlyHarmAnalysisPeriod}
        useV2Metrics={isMetricsV2Enabled}
        useRaqiSignificance={isExperimentSignificanceCaasEnabled}
        variantSampleSizes={variantSampleSizes}
        metricSampleSizes={metricSampleSizes}
        metricVariantSampleSizes={metricVariantSampleSizes}
      />
      <ExperimentMetricsResultTable
        orderedExperimentVariants={orderedVariants}
        state={learningMetricState}
        titleKey={translationKey(
          'Title.LearningMetrics',
          TranslationNamespace.UniverseConfigAndExperimentation,
        )}
        tooltipKey={translationKey(
          'Description.ExperimentResultTable.Metrics',
          TranslationNamespace.UniverseConfigAndExperimentation,
        )}
        raqiResponseByMetric={responsesByLearningMetric}
        metricsByKey={metricsByKey}
        experimentVariantsResults={experimentVariantsResults}
        resultsSource={resultsSource}
        isSRMDetected={isSRMDetected}
        isEarlyHarmAnalysisPeriod={isEarlyHarmAnalysisPeriod}
        useV2Metrics={isMetricsV2Enabled}
        useRaqiSignificance={isExperimentSignificanceCaasEnabled}
        variantSampleSizes={variantSampleSizes}
        metricSampleSizes={metricSampleSizes}
        metricVariantSampleSizes={metricVariantSampleSizes}
      />
      {/* TODO (ELO-202): Show chart for EHD when enrolled in CAS */}
      {!isEarlyHarmAnalysisPeriod &&
        isNonEmptyArray(availableMetricOptions) &&
        (isLiftChartEnabled ? (
          <Grid item XSmall={12}>
            <ExperimentLiftChart
              experimentId={experimentId}
              metrics={availableMetricOptions}
              orderedVariants={orderedVariants}
              timeSpec={chartTimeSpec}
              isSRMDetected={isSRMDetected}
            />
          </Grid>
        ) : (
          <ExperimentMetricsResultChart
            experimentId={experimentId}
            metrics={availableMetricOptions}
            timeSpec={chartTimeSpec}
            isSRMDetected={isSRMDetected}
            useV2Metrics={isMetricsV2Enabled}
          />
        ))}
    </Grid>
  );
};

export default ExperimentationResultsTab;
