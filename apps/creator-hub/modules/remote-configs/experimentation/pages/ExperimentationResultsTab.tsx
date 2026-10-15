import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { startOfToday, subDays } from '@rbx/core';
import { RAQIV2Dimension, RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { CircularProgress, Grid } from '@rbx/ui';
import {
  isEhdResultsEnabled as isEhdResultsEnabledFlag,
  isExperimentMetricsV2Enabled as isExperimentMetricsV2EnabledFlag,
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
import {
  hasExperimentStarted,
  isExperimentHarmDetected,
  isExperimentRunningAndDurationMet,
  isExperimentStoppable,
} from '../../utils/experimentProperties';
import {
  apiRpnTokensToRpnRuleTokens,
  hasTargetingCriteriaTokens,
} from '../../utils/experimentTargetingTransforms';
import getExperimentTimeSpec from '../../utils/experimentTimeSpec';
import { getRpnTokenChipSegments } from '../../utils/getRpnTokenChipSegments';
import EarlyHarmBanner from '../components/EarlyHarmBanner';
import EmptyExperimentResultsCard from '../components/EmptyExperimentResultsCard';
import ExperimentMetricsResultChart from '../components/ExperimentMetricsResultChart';
import ExperimentMetricsResultTable from '../components/ExperimentMetricsResultTable';
import ExperimentSignificanceNotificationArea from '../components/ExperimentSignificanceNotificationArea';
import SRMBanner from '../components/SRMBanner';
import StopExperimentButton from '../components/StopExperimentButton';
import useExperiment from '../hooks/useExperiment';
import useExperimentSRMDetected from '../hooks/useExperimentSRMDetected';
import useExperimentVariantsResults from '../hooks/useExperimentVariantsResults';
import type { ResultsMetric } from '../utils/resultsMetric';
import {
  builtInRaqiResultsMetric,
  resultsMetricKey,
  resultsMetricQueryMetric,
  toResultsMetrics,
} from '../utils/resultsMetric';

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
    { universeId: resource.id },
  );
  const isMetricsV2Enabled = isMetricsV2FlagReady && (isMetricsV2FlagValue ?? false);
  const { experiment, isDataLoading: isExperimentLoading } = useExperiment({
    experimentId,
  });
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

  const isHarmDetected = useMemo(
    () => isExperimentHarmDetected(experimentVariantsResults),
    [experimentVariantsResults],
  );
  const hasSufficientSampleSize = useMemo(
    () =>
      Array.from(experimentVariantsResults?.variantResults.values() ?? []).every((metricResults) =>
        Array.from(metricResults.values()).every(
          (metricResult) => metricResult.hasSufficientSampleSize,
        ),
      ),
    [experimentVariantsResults],
  );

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

  const actionInNotificationArea = useMemo(() => {
    if (
      !experiment ||
      !isExperimentStoppable(experiment.state) ||
      !isExperimentRunningAndDurationMet(experiment)
    ) {
      return undefined;
    }

    return (
      <StopExperimentButton
        buttonLabel={translate(
          translationKey(
            'Label.StopExperimentButton.MakeDecision',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )}
        buttonColor='primaryBrand'
        buttonVariant='contained'
        experimentId={experimentId}
      />
    );
  }, [experiment, experimentId, translate]);

  const { isSRMDetected, isLoading: isSRMLoading } = useExperimentSRMDetected(experimentId);

  const banner = useMemo(() => {
    if (isSRMDetected) {
      return <SRMBanner />;
    }

    if (!experiment) {
      return null;
    }

    return (
      <>
        {isEarlyHarmAnalysisPeriod ? (
          <EarlyHarmBanner
            experiment={experiment}
            experimentVariantsResults={experimentVariantsResults}
            isHarmDetected={isHarmDetected}
            hasSufficientSampleSize={hasSufficientSampleSize}
          />
        ) : (
          <ExperimentSignificanceNotificationArea
            experiment={experiment}
            action={actionInNotificationArea}
            experimentVariantsResults={experimentVariantsResults}
          />
        )}
      </>
    );
  }, [
    actionInNotificationArea,
    experiment,
    experimentVariantsResults,
    isSRMDetected,
    isEarlyHarmAnalysisPeriod,
    isHarmDetected,
    hasSufficientSampleSize,
  ]);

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
      {banner}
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
      />
      {/* TODO (ELO-202): Show chart for EHD when enrolled in CAS */}
      {!isEarlyHarmAnalysisPeriod && isNonEmptyArray(availableMetricOptions) && (
        <ExperimentMetricsResultChart
          experimentId={experimentId}
          metrics={availableMetricOptions}
          timeSpec={chartTimeSpec}
          isSRMDetected={isSRMDetected}
          useV2Metrics={isMetricsV2Enabled}
        />
      )}
    </Grid>
  );
};

export default ExperimentationResultsTab;
