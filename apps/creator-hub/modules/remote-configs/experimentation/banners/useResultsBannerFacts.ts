import { useMemo } from 'react';
import { addDays } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { isEhdResultsEnabled as isEhdResultsEnabledFlag } from '@generated/flags/creatorAnalytics';
import type { ExperimentResultsSource } from '../../api/universeExperimentationClientEnums';
import { ExperimentState } from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperiment,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';
import {
  getExperimentHarmSummary,
  isExperimentHarmDetected,
  isExperimentRunningAndDurationMet,
} from '../../utils/experimentProperties';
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
}: {
  experimentId: string;
  experiment?: ValidExperiment;
  // The tab's latest results. The Details tab has none, which reads as no data.
  experimentVariantsResults?: ValidExperimentVariantsResults;
  resultsSource?: ExperimentResultsSource;
}): ResultsBannerInputs | undefined => {
  const { ready: isEhdResultsFlagReady, value: isEhdResultsFlagValue } =
    useFlag(isEhdResultsEnabledFlag);
  const isEhdResultsEnabled = isEhdResultsFlagReady && (isEhdResultsFlagValue ?? false);
  const { isSRMDetected } = useExperimentSRMDetected(experimentId);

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
        }),
        ehd: isEhdResultsEnabled && experiment.isEarlyHarmAnalysisPeriod,
        harmDetected: isExperimentHarmDetected(experimentVariantsResults),
        sufficientSample: hasSufficientEarlyHarmSampleSize(experimentVariantsResults),
        srm: isSRMDetected,
        // The enrollment check isn't wired up yet.
        enrollment: 'notChecked',
      },
      context: {
        experimentId,
        isEhdResultsEnabled,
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
      },
    };
  }, [
    experiment,
    experimentId,
    experimentVariantsResults,
    isEhdResultsEnabled,
    isSRMDetected,
    resultsSource,
  ]);
};

export default useResultsBannerFacts;
