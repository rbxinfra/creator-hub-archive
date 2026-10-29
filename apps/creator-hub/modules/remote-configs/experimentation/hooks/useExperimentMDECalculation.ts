import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from '@rbx/react-utilities';
import type {
  ExperimentMetricInput,
  TargetingCriteria,
} from '@modules/clients/analytics/universeExperimentation';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import type { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import { useCreatorExperimentationClient } from '../../CreatorExperimentationClientProvider';

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
const interval = 2000; // 2 seconds
const maxAttempts = 20;
const DEBOUNCE_DELAY = 300; // 300ms debounce delay

// `ExperimentApiErrorType.MDE_UNDEFINED` as sent in an MDE operation's numeric
// `error.code`: the goal metric's baseline is ~0, so a relative MDE does not exist.
export const MDE_UNDEFINED_ERROR_CODE = 28;

export const isMdeUndefinedError = (error: unknown): boolean =>
  error instanceof Error && error.cause === MDE_UNDEFINED_ERROR_CODE;

const useExperimentMDECalculation = ({
  exposurePercent,
  goalMetric,
  goalMetricInput,
  durationDays,
  baselineProportion,
  variantProportions,
  targetingCriteria,
}: {
  exposurePercent: number;
  goalMetric: ExperimentMetric | null;
  // A custom goal metric, sent instead of `goalMetric` when set.
  goalMetricInput?: ExperimentMetricInput;
  durationDays: number;
  baselineProportion: number;
  variantProportions: number[];
  targetingCriteria?: TargetingCriteria;
}) => {
  const { id: universeId } = useUniverseResource();
  const client = useCreatorExperimentationClient();

  // Debounce the parameters to prevent frequent API calls while user is typing
  const debouncedExposurePercent = useDebounce(exposurePercent, DEBOUNCE_DELAY);
  const debouncedDurationDays = useDebounce(durationDays, DEBOUNCE_DELAY);
  const debouncedBaselineProportion = useDebounce(baselineProportion, DEBOUNCE_DELAY);
  const debouncedVariantProportions = useDebounce(variantProportions, DEBOUNCE_DELAY);
  const debouncedTargetingCriteria = useDebounce(targetingCriteria, DEBOUNCE_DELAY);
  const debouncedTargetingCriteriaKey = useMemo(
    () => JSON.stringify(debouncedTargetingCriteria ?? null),
    [debouncedTargetingCriteria],
  );
  // Custom metric filters are edited in the form, so the input is debounced too.
  const debouncedGoalMetricInput = useDebounce(goalMetricInput, DEBOUNCE_DELAY);
  const debouncedGoalMetricInputKey = useMemo(
    () => JSON.stringify(debouncedGoalMetricInput ?? null),
    [debouncedGoalMetricInput],
  );
  const hasGoal = !!goalMetric || !!debouncedGoalMetricInput;

  const fetchMDE = useCallback(() => {
    const mdeData = {
      exposurePercent: debouncedExposurePercent,
      durationDays: debouncedDurationDays,
      baselineProportion: debouncedBaselineProportion,
      variantProportions: debouncedVariantProportions,
      targetingCriteria: debouncedTargetingCriteria,
    };

    if (debouncedGoalMetricInput) {
      return client.v1UniversesUniverseIdExperimentMdePost({
        universeId,
        calculateExperimentMdeData: { ...mdeData, goalMetricInput: debouncedGoalMetricInput },
      });
    }

    if (!goalMetric) {
      return Promise.resolve({
        done: false,
      } as const);
    }

    return client.v1UniversesUniverseIdExperimentMdePost({
      universeId,
      calculateExperimentMdeData: { ...mdeData, universeGoalMetric: goalMetric },
    });
  }, [
    debouncedBaselineProportion,
    client,
    debouncedTargetingCriteria,
    debouncedDurationDays,
    debouncedExposurePercent,
    debouncedGoalMetricInput,
    goalMetric,
    universeId,
    debouncedVariantProportions,
  ]);

  const pollMDE = useCallback(async () => {
    let response = await fetchMDE();

    let attempts = 1;
    while (!response.done) {
      if (attempts > maxAttempts) {
        throw new Error('Error: reached out max number of attempts');
      }

      await sleep(interval);
      response = await fetchMDE();

      attempts += 1;
    }

    if (response.isError) {
      throw new TypeError(response.error.message, { cause: response.error.code });
    }

    return response.mde;
  }, [fetchMDE]);

  const select = useCallback(
    ({
      totalSampleSize,
      mdeRelativePercentages,
      minimumSampleSizeThreshold,
      isApproximate,
    }: {
      totalSampleSize: number;
      mdeRelativePercentages: number[];
      minimumSampleSizeThreshold: number;
      isApproximate: boolean;
    }) => {
      // 1. get max relative percentage
      const maxMdeRelativePercentage = Math.max(...mdeRelativePercentages);
      const indexOfMaxMdeRelativePercentage =
        mdeRelativePercentages.indexOf(maxMdeRelativePercentage);

      // 2. get variant proportion of max relative percentage
      const variantProportionOfMaxMdeRelativePercentage =
        variantProportions[indexOfMaxMdeRelativePercentage] / 100;

      // 3. get sample size for that variant
      const sampleSize = totalSampleSize * variantProportionOfMaxMdeRelativePercentage;

      return {
        totalSampleSize,
        mdeRelativePercentage: maxMdeRelativePercentage,
        meetThreshold: sampleSize >= minimumSampleSizeThreshold,
        isApproximate,
      };
    },
    [variantProportions],
  );
  const { data, isFetching, error } = useQuery({
    queryKey: [
      'experiment-mde',
      universeId,
      goalMetric,
      debouncedGoalMetricInputKey,
      debouncedDurationDays,
      debouncedExposurePercent,
      debouncedBaselineProportion,
      ...debouncedVariantProportions,
      debouncedTargetingCriteriaKey,
    ],
    queryFn: pollMDE,
    enabled: !!universeId && hasGoal && !!debouncedDurationDays && !!debouncedExposurePercent,
    select,
  });

  return useMemo(
    () => ({
      mde: data,
      isFetching,
      error,
    }),
    [data, isFetching, error],
  );
};

export default useExperimentMDECalculation;
