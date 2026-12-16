import { useMemo } from 'react';
import { addDays } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import {
  isEhdResultsEnabled as isEhdResultsEnabledFlag,
  isExperimentSignificanceCaasEnabled as isExperimentSignificanceCaasEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import type { ExperimentResultsSource } from '../../api/universeExperimentationClientEnums';
import { ExperimentState } from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperiment,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';
import {
  getExperimentHarmSummary,
  getExperimentRunningDays,
  isExperimentHarmDetected,
  isExperimentRunningAndDurationMet,
} from '../../utils/experimentProperties';
import { useIsEhdTabEnabled } from '../hooks/useEarlyHarmDetection';
import useExperimentEnrollmentWarning from '../hooks/useExperimentEnrollmentWarning';
import type { ExperimentSignificance } from '../hooks/useExperimentSignificance';
import useExperimentSRMDetected from '../hooks/useExperimentSRMDetected';
import type { ResultsBannerFacts } from './bannerFacts';
import { getResultsSignificance, hasSufficientEarlyHarmSampleSize } from './bannerFacts';
import type { BannerContext } from './bannerRegistry';

export type ResultsBannerInputs = {
  facts: ResultsBannerFacts;
  context: BannerContext;
};

/**
 * Computes the facts the Results and Details tab rules test, and the copy context their banners
 * read. Undefined until the experiment has loaded.
 */
const useResultsBannerFacts = ({
  experimentId,
  experiment,
  experimentVariantsResults,
  resultsSource,
  caasSignificance,
}: {
  experimentId: string;
  experiment?: ValidExperiment;
  // The tab's latest results. The Details tab has none, which reads as no data.
  experimentVariantsResults?: ValidExperimentVariantsResults;
  resultsSource?: ExperimentResultsSource;
  // The Results tab's `useExperimentSignificance` answer. Only used with batch results.
  caasSignificance?: ExperimentSignificance;
}): ResultsBannerInputs | undefined => {
  const { ready: isEhdResultsFlagReady, value: isEhdResultsFlagValue } =
    useFlag(isEhdResultsEnabledFlag);
  const isEhdResultsEnabled = isEhdResultsFlagReady && (isEhdResultsFlagValue ?? false);
  // The Early harm detection tab and the alerts above the tabs replace the early harm banners.
  const { isEhdTabEnabled } = useIsEhdTabEnabled();
  const { ready: isSignificanceFlagReady, value: isSignificanceFlagValue } = useFlag(
    isExperimentSignificanceCaasEnabledFlag,
  );
  const isExperimentSignificanceCaasEnabled =
    isSignificanceFlagReady && (isSignificanceFlagValue ?? false);
  const { isSRMDetected } = useExperimentSRMDetected(experimentId);
  const enrollment = useExperimentEnrollmentWarning(experiment);

  return useMemo(() => {
    if (!experiment) {
      return undefined;
    }

    const { harmingMetricsCount, mostHarmfulMetric } =
      getExperimentHarmSummary(experimentVariantsResults);

    return {
      facts: {
        state: experiment.state,
        durationMet: isExperimentRunningAndDurationMet(experiment),
        significance: getResultsSignificance({
          experiment,
          experimentVariantsResults,
          resultsSource,
          caasSignificance,
        }),
        ehd: isEhdResultsEnabled && !isEhdTabEnabled && experiment.isEarlyHarmAnalysisPeriod,
        harmDetected: isExperimentHarmDetected(experimentVariantsResults),
        sufficientSample: hasSufficientEarlyHarmSampleSize(experimentVariantsResults),
        srm: isSRMDetected,
        enrollment,
      },
      context: {
        experimentId,
        isEhdResultsEnabled,
        isExperimentSignificanceCaasEnabled,
        plannedEndTime:
          experiment.state === ExperimentState.Running
            ? addDays(experiment.startedTime, experiment.durationDays)
            : undefined,
        stoppedTime:
          experiment.state === ExperimentState.Completed ||
          experiment.state === ExperimentState.Cancelled
            ? experiment.stoppedTime
            : undefined,
        harm: { harmingMetricsCount, mostHarmfulMetric },
        daysRunning: getExperimentRunningDays(experiment),
      },
    };
  }, [
    caasSignificance,
    enrollment,
    experiment,
    experimentId,
    experimentVariantsResults,
    isEhdResultsEnabled,
    isEhdTabEnabled,
    isExperimentSignificanceCaasEnabled,
    isSRMDetected,
    resultsSource,
  ]);
};

export default useResultsBannerFacts;
