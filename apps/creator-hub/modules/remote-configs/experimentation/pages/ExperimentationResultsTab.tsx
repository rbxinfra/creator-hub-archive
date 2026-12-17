import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { startOfToday, subDays } from '@rbx/core';
import {
  RAQIV2Dimension,
  RAQIV2DimensionDisplayConfig,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import { useFlag } from '@rbx/flags';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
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
import AnalyticsQueryRetry from '@modules/experience-analytics-shared/components/AnalyticsQueryRetry';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { getLatestMappedAnalyticsQueryErrors } from '@modules/experience-analytics-shared/hooks/analyticsQueryResultAdapters';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useMappedApiRequest from '@modules/experience-analytics-shared/hooks/useMappedApiRequest';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import combineRAQIV2QueryResponses from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import makeRAQIV2Request from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';
import { isRAQIV2LoadingException } from '@modules/experience-analytics-shared/utils/RAQIV2InternalException';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  ExperimentState,
  ExperimentResultsSource,
} from '../../api/universeExperimentationClientEnums';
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
import { EarlyHarmActiveAlert } from '../components/EarlyHarmAlerts';
import EmptyExperimentResultsCard from '../components/EmptyExperimentResultsCard';
import ExperimentLiftChart from '../components/ExperimentLiftChart';
import ExperimentMetricsResultChart from '../components/ExperimentMetricsResultChart';
import ExperimentMetricsResultTable from '../components/ExperimentMetricsResultTable';
import ExperimentStartedTime from '../components/ExperimentStartedTime';
import NoDailyResultsCard from '../components/NoDailyResultsCard';
import {
  ExperimentSegmentationDimensionByValue,
  ExperimentSegmentationDimensions,
  NoExperimentSegmentationValue,
} from '../constants/experimentSegmentation';
import { useIsEhdTabEnabled, useIsInEarlyHarmWindow } from '../hooks/useEarlyHarmDetection';
import useExperiment from '../hooks/useExperiment';
import useExperimentMetricsQuery from '../hooks/useExperimentMetricsQuery';
import useExperimentSignificance from '../hooks/useExperimentSignificance';
import useExperimentSRMDetected from '../hooks/useExperimentSRMDetected';
import useExperimentVariantsResults from '../hooks/useExperimentVariantsResults';
import type { ResultsMetric } from '../utils/resultsMetric';
import {
  resultsMetricExperimentMetricKey,
  resultsMetricKey,
  resultsMetricSegmentedQueryMetric,
  toResultsMetrics,
} from '../utils/resultsMetric';
import {
  EXPERIMENT_SAMPLE_SIZE_KEY,
  parseSegmentedVariantSampleSizes,
  parseVariantSampleSizes,
  resultsMetricSampleSizeMetric,
  totalSampleSize,
} from '../utils/sampleSize';
import { getTargetedSegmentationDimensions } from '../utils/targetedSegmentationDimensions';

const emptyArray: never[] = [];

// Whether any metric's RAQI response has a value.
const hasRaqiValues = (responses: ReadonlyMap<string, RAQIV2QueryResponses | null>) =>
  Array.from(responses.values()).some(
    (metricResponses) =>
      metricResponses !== null &&
      (combineRAQIV2QueryResponses(metricResponses).response?.values ?? []).some((value) =>
        (value.dataPoints ?? []).some((dataPoint) => dataPoint.value != null),
      ),
  );

type ExperimentationResultsTabProps = {
  experimentId: string;
  // Opens the Early harm detection tab at its metrics. Used with `isEhdTabEnabled`.
  onSeeEarlyHarmMetrics?: () => void;
};

const ExperimentationResultsTab: FC<ExperimentationResultsTabProps> = ({
  experimentId,
  onSeeEarlyHarmMetrics,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const translationDependencies = useRAQIV2TranslationDependencies();
  // Sample sizes still use the legacy gateway cache. Migrated metrics select their client in the query hook.
  const { client: raqiClient } = useRAQIV2Client(false);
  const resource = useUniverseResource();
  const { ready: isEhdResultsFlagReady, value: isEhdResultsFlagValue } =
    useFlag(isEhdResultsEnabledFlag);
  const isEhdResultsEnabled = isEhdResultsFlagReady && (isEhdResultsFlagValue ?? false);
  // With the Early harm detection tab, this tab always shows daily results.
  const { ready: isEhdTabFlagReady, isEhdTabEnabled } = useIsEhdTabEnabled();
  const {
    ready: isExperimentationSegmentationEnabledFlagReady,
    value: isExperimentationSegmentationEnabledFlagValue,
  } = useFlag(isExperimentSegmentationEnabledFlag, { universeId: resource.id });
  const isExperimentSegmentationEnabled =
    isExperimentationSegmentationEnabledFlagReady &&
    (isExperimentationSegmentationEnabledFlagValue ?? false);
  const { ready: isMetricsV2FlagReady, value: isMetricsV2FlagValue } = useFlag(
    isExperimentMetricsV2EnabledFlag,
  );
  const isMetricsV2Enabled = isMetricsV2FlagReady && (isMetricsV2FlagValue ?? false);
  const [segmentationDimension, setSegmentationDimension] = useState<RAQIV2Dimension>();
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
  const { isSRMDetected, isLoading: isSRMLoading } = useExperimentSRMDetected(experimentId);
  const startedTime = experiment ? getExperimentStartedTime(experiment) : undefined;
  const isEarlyHarmAnalysisPeriod =
    isEhdResultsEnabled && !isEhdTabEnabled && !!experiment?.isEarlyHarmAnalysisPeriod;
  const isInEarlyHarmWindow = useIsInEarlyHarmWindow(experiment);

  // Disable metric requests if EHD period and the EHD flags are not ready
  const isEhdResultsSourceReady = isEhdResultsFlagReady && isEhdTabFlagReady;
  const areMetricRequestsEnabled =
    !experiment?.isEarlyHarmAnalysisPeriod || isEhdResultsSourceReady;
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
    // With the Early harm detection tab, EHD results live there, including those of an experiment
    // stopped inside its window, so this tab shows daily results only.
    fallbackResultsSource:
      isEhdResultsEnabled && !isEhdTabEnabled ? ExperimentResultsSource.Ehd : undefined,
    disabled:
      !isEhdResultsSourceReady ||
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

  const {
    goalMetricsQuery,
    learningMetricsQuery,
    goalMetricState,
    learningMetricState,
    responsesByGoalMetric,
    responsesByLearningMetric,
  } = useExperimentMetricsQuery({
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
    enabled: areRaqiRequestsEnabled && !resource.isLoading,
  });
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

  // Segments are a V2-path feature: each metric's V2 result metric (value, confidence interval
  // and significance) and its sample-size metric are queried again, broken down by the selected
  // segment dimension. Early-harm results come from the results API, and an experiment with a
  // sample ratio mismatch hides its results, so neither has segments.
  const segmentedMetricKeys = useMemo(
    () =>
      availableMetricOptions
        .filter((metric) => resultsMetricSegmentedQueryMetric(metric) !== undefined)
        .map(resultsMetricKey),
    [availableMetricOptions],
  );
  const areSegmentsAvailable =
    isMetricsV2Enabled &&
    isExperimentSegmentationEnabled &&
    !isEarlyHarmAnalysisPeriod &&
    !isSRMDetected &&
    segmentedMetricKeys.length > 0;
  // A dimension the experiment targets has one segment, since all its players are in it, so it's
  // not offered as a breakdown.
  const segmentationDimensionOptions = useMemo(() => {
    const targetedDimensions = getTargetedSegmentationDimensions(experiment?.targetingCriteria);
    return ExperimentSegmentationDimensions.filter(
      (dimension) => !targetedDimensions.has(dimension),
    );
  }, [experiment?.targetingCriteria]);
  const selectedSegmentationDimension =
    segmentationDimension && segmentationDimensionOptions.includes(segmentationDimension)
      ? segmentationDimension
      : undefined;
  const activeSegmentationDimension = areSegmentsAvailable
    ? selectedSegmentationDimension
    : undefined;
  const areSegmentedRequestsEnabled =
    areRaqiRequestsEnabled && activeSegmentationDimension !== undefined;

  const makeSegmentedRequestsForMetrics = useCallback(
    async (keys: string[]): Promise<Map<string, RAQIV2QueryResponses>> => {
      if (!activeSegmentationDimension) {
        return new Map();
      }

      const responses = await Promise.all(
        keys.map(async (key) => {
          const resultsMetric = metricsByKey.get(key);
          const raqiMetric = resultsMetric
            ? resultsMetricSegmentedQueryMetric(resultsMetric)
            : undefined;
          if (!raqiMetric) {
            return { key, response: { response: null } };
          }

          // Custom metrics are additionally filtered and broken down by their
          // ExperimentMetricKey (the `id:version` key), like the unsegmented query.
          const experimentMetricKey = resultsMetric
            ? resultsMetricExperimentMetricKey(resultsMetric)
            : undefined;
          try {
            const response = await makeRAQIV2Request(
              {
                resource,
                metric: raqiMetric,
                granularity: RAQIV2MetricGranularity.None,
                breakdown: [
                  ...(experimentMetricKey !== undefined
                    ? [RAQIV2Dimension.ExperimentMetricKey]
                    : []),
                  RAQIV2Dimension.ExperimentVariant,
                  RAQIV2Dimension.MetricResultType,
                  activeSegmentationDimension,
                ],
                filter: [
                  { dimension: RAQIV2Dimension.Experiment, values: [experimentId] },
                  ...(experimentMetricKey !== undefined
                    ? [
                        {
                          dimension: RAQIV2Dimension.ExperimentMetricKey,
                          values: [experimentMetricKey],
                        },
                      ]
                    : []),
                ],
                timeSpec,
              },
              raqiClient,
            );
            return { key, response };
          } catch (e) {
            if (isRAQIV2LoadingException(e)) {
              throw e;
            }
            // Segments are supplementary: a failed request leaves that metric without segment
            // rows instead of failing the results.
            return { key, response: { response: null } };
          }
        }),
      );
      return new Map(responses.map(({ key, response }) => [key, response]));
    },
    [activeSegmentationDimension, experimentId, metricsByKey, raqiClient, resource, timeSpec],
  );

  const { data: segmentedResponsesByMetric } = useMappedApiRequest(
    segmentedMetricKeys,
    makeSegmentedRequestsForMetrics,
    areSegmentedRequestsEnabled,
  );

  // Each segment's sample size for each metric: the users that variant's result for the metric
  // is based on within the segment, keyed by metric key, then segment value, then variant label.
  const segmentedSampleSizeKeys = useMemo(
    () =>
      isSampleSizeEnabled
        ? availableMetricOptions
            .filter((metric) => resultsMetricSampleSizeMetric(metric) !== undefined)
            .map(resultsMetricKey)
        : emptyArray,
    [availableMetricOptions, isSampleSizeEnabled],
  );

  const makeSegmentedSampleSizeRequests = useCallback(
    async (keys: string[]): Promise<Map<string, RAQIV2QueryResponses>> => {
      if (!activeSegmentationDimension) {
        return new Map();
      }

      const responses = await Promise.all(
        keys.map(async (key) => {
          const resultsMetric = metricsByKey.get(key);
          const metric = resultsMetric ? resultsMetricSampleSizeMetric(resultsMetric) : undefined;
          if (!resultsMetric || !metric) {
            return { key, response: { response: null } };
          }

          // As in `makeSampleSizeRequests`, a custom metric is filtered by its
          // ExperimentMetricKey, which also requires the breakdown.
          const experimentMetricKey = resultsMetricExperimentMetricKey(resultsMetric);
          try {
            const response = await makeRAQIV2Request(
              {
                resource,
                metric,
                granularity: RAQIV2MetricGranularity.None,
                breakdown: [
                  ...(experimentMetricKey !== undefined
                    ? [RAQIV2Dimension.ExperimentMetricKey]
                    : []),
                  RAQIV2Dimension.ExperimentVariant,
                  activeSegmentationDimension,
                ],
                filter: [
                  { dimension: RAQIV2Dimension.Experiment, values: [experimentId] },
                  ...(experimentMetricKey !== undefined
                    ? [
                        {
                          dimension: RAQIV2Dimension.ExperimentMetricKey,
                          values: [experimentMetricKey],
                        },
                      ]
                    : []),
                ],
                timeSpec,
              },
              raqiClient,
            );
            return { key, response };
          } catch (e) {
            if (isRAQIV2LoadingException(e)) {
              throw e;
            }
            // Sample sizes are supplementary: a failed request hides that count.
            return { key, response: { response: null } };
          }
        }),
      );
      return new Map(responses.map(({ key, response }) => [key, response]));
    },
    [activeSegmentationDimension, experimentId, metricsByKey, raqiClient, resource, timeSpec],
  );

  const { data: segmentedSampleSizeResponses } = useMappedApiRequest(
    segmentedSampleSizeKeys,
    makeSegmentedSampleSizeRequests,
    areSampleSizeRequestsEnabled && areSegmentedRequestsEnabled,
  );

  const segmentedMetricVariantSampleSizes = useMemo(() => {
    const sampleSizes = new Map<string, Map<string, Map<string, number>>>();
    if (!isSampleSizeEnabled || !activeSegmentationDimension) {
      return sampleSizes;
    }
    availableMetricOptions.forEach((metric) => {
      const key = resultsMetricKey(metric);
      const segmentSizes = parseSegmentedVariantSampleSizes(
        segmentedSampleSizeResponses.get(key),
        activeSegmentationDimension,
        resultsMetricExperimentMetricKey(metric),
      );
      if (segmentSizes.size > 0) {
        sampleSizes.set(key, segmentSizes);
      }
    });
    return sampleSizes;
  }, [
    activeSegmentationDimension,
    availableMetricOptions,
    isSampleSizeEnabled,
    segmentedSampleSizeResponses,
  ]);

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

  const onSegmentationDimensionChange = useCallback((value: string) => {
    setSegmentationDimension(ExperimentSegmentationDimensionByValue.get(value));
  }, []);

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

  // `useFlag` starts unresolved on every mount. When the tab remounts with cached results, waiting
  // for the EHD flags keeps it from briefly rendering the layout for the wrong flag value.
  if (
    isExperimentLoading ||
    isLoadingExperimentVariantsResults ||
    isSRMLoading ||
    !isEhdResultsSourceReady
  ) {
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

  const earlyHarmActiveAlert =
    isInEarlyHarmWindow && onSeeEarlyHarmMetrics ? (
      <EarlyHarmActiveAlert onSeeEarlyHarmMetrics={onSeeEarlyHarmMetrics} />
    ) : null;

  const bannerStack = bannerInputs ? (
    <BannerStack banners={banners} context={bannerInputs.context} />
  ) : null;
  // The early harm alert sits 32px above the results banners, closer than the page's other rows.
  const alerts =
    earlyHarmActiveAlert && bannerStack ? (
      <div className='flex flex-col gap-[var(--size-800)] width-full'>
        {earlyHarmActiveAlert}
        {bannerStack}
      </div>
    ) : (
      (earlyHarmActiveAlert ?? bannerStack)
    );

  // Until the first reporting day lands, a running experiment has no daily results to show. RAQI
  // serves some daily values (custom, ads and V2 metrics), so both sources must be empty.
  const mayHaveNoDailyResults =
    isEhdTabEnabled &&
    experiment?.state === ExperimentState.Running &&
    resultsSource === ExperimentResultsSource.Batch &&
    experimentVariantsResults?.variantResults.size === 0 &&
    // A failed request may have no response entry. Show its error on the scorecard.
    !goalMetricState.isResponseFailed &&
    !learningMetricState.isResponseFailed &&
    !goalMetricState.isUserForbidden &&
    !learningMetricState.isUserForbidden;
  // Keep the spinner until RAQI has answered for every metric, so the scorecards don't flash before
  // the empty state. A request can stop loading without an answer, for example when it's retried
  // after a resource-loading error, so the responses themselves are checked too.
  const hasAllRaqiResponses =
    goalMetricKeys.every((key) => responsesByGoalMetric.has(key)) &&
    learningMetricKeys.every((key) => responsesByLearningMetric.has(key));
  if (
    mayHaveNoDailyResults &&
    (goalMetricState.isDataLoading || learningMetricState.isDataLoading || !hasAllRaqiResponses)
  ) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }
  const hasNoDailyResults =
    mayHaveNoDailyResults &&
    !hasRaqiValues(responsesByGoalMetric) &&
    !hasRaqiValues(responsesByLearningMetric);
  if (hasNoDailyResults) {
    return (
      <Grid container item XSmall={12} gap='24px'>
        {alerts}
        <NoDailyResultsCard />
      </Grid>
    );
  }

  // With no targeting, the start date fills the breakdown row's empty left side, so it shares a
  // line with the breakdown prompt instead of sitting alone above it.
  const isStartedTimeInBreakdownRow = !targetingSegments && areSegmentsAvailable;

  return (
    <Grid container item XSmall={12} gap='40px'>
      {alerts}
      {startedTime && !isStartedTimeInBreakdownRow && (
        <div className='width-full'>
          <ExperimentStartedTime startedTime={startedTime} withDate />
        </div>
      )}
      {isExperimentSegmentationEnabled && (targetingSegments ?? areSegmentsAvailable) && (
        <div
          className='flex flex-row items-end gap-small width-full'
          data-testid='experiment-results-breakdown-row'>
          {isStartedTimeInBreakdownRow && startedTime && (
            <ExperimentStartedTime startedTime={startedTime} withDate />
          )}
          {targetingSegments && (
            // Takes the room the dropdown leaves and may shrink below its content, so the chips
            // measure that width and truncate instead of pushing the dropdown off the edge.
            <div className='flex flex-col gap-small grow-1 min-width-0 basis-0'>
              <div className='text-heading-small'>
                {translate(
                  translationKey(
                    'Label.Targeting',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
              </div>
              <TargetingCriteriaChips segments={targetingSegments} />
            </div>
          )}
          {areSegmentsAvailable && (
            <div className='width-[220px] shrink-0 margin-left-auto'>
              <Dropdown
                size='Medium'
                label={translate(
                  translationKey(
                    'Label.Dropdown.BreakdownBy',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
                // Explains how to read segment results, so it only shows once a breakdown is
                // selected.
                labelTooltip={
                  selectedSegmentationDimension
                    ? {
                        title: translate(
                          translationKey(
                            'Label.ExperimentResults.SegmentResultsTitle',
                            TranslationNamespace.UniverseConfigAndExperimentation,
                          ),
                        ),
                        description: translate(
                          translationKey(
                            'Description.ExperimentResults.MoreSegmentBreakdownInfo',
                            TranslationNamespace.UniverseConfigAndExperimentation,
                          ),
                        ),
                      }
                    : undefined
                }
                placeholder={translate(
                  translationKey('Label.None', TranslationNamespace.Analytics),
                )}
                value={selectedSegmentationDimension ?? NoExperimentSegmentationValue}
                onValueChange={onSegmentationDimensionChange}>
                <Menu>
                  <MenuItem
                    value={NoExperimentSegmentationValue}
                    title={translate(translationKey('Label.None', TranslationNamespace.Analytics))}
                  />
                  {segmentationDimensionOptions.map((dimension) => (
                    <MenuItem
                      key={dimension}
                      value={dimension}
                      title={translate(RAQIV2DimensionDisplayConfig[dimension].name)}
                    />
                  ))}
                </Menu>
              </Dropdown>
            </div>
          )}
        </div>
      )}
      {goalMetricsQuery &&
        goalMetricState.isResponseFailed &&
        getLatestMappedAnalyticsQueryErrors(goalMetricsQuery).hasNonForbiddenFailure && (
          <AnalyticsQueryRetry
            showMessage={false}
            refresh={goalMetricsQuery.refresh}
            isRefreshing={goalMetricsQuery.isRefreshing}
          />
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
        segmentedRaqiResponseByMetric={segmentedResponsesByMetric}
        segmentDimension={activeSegmentationDimension}
        // The goal metrics come first, so their first row shows the segments of a new breakdown.
        expandFirstSegmentRow
        segmentedMetricVariantSampleSizes={segmentedMetricVariantSampleSizes}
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
      {learningMetricsQuery &&
        learningMetricState.isResponseFailed &&
        getLatestMappedAnalyticsQueryErrors(learningMetricsQuery).hasNonForbiddenFailure && (
          <AnalyticsQueryRetry
            showMessage={false}
            refresh={learningMetricsQuery.refresh}
            isRefreshing={learningMetricsQuery.isRefreshing}
          />
        )}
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
        segmentedRaqiResponseByMetric={segmentedResponsesByMetric}
        segmentDimension={activeSegmentationDimension}
        segmentedMetricVariantSampleSizes={segmentedMetricVariantSampleSizes}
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
              segmentDimension={activeSegmentationDimension}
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
