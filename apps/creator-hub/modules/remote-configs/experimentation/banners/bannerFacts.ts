import type { ExperimentState } from '../../api/universeExperimentationClientEnums';
import { ExperimentResultsSource } from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperiment,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';
import { isExperimentStatsSig } from '../../utils/experimentProperties';
import type { ExperimentSignificance } from '../hooks/useExperimentSignificance';

// `notChecked`: the check doesn't apply yet, or it failed. `pending`: the check is in flight.
export type EnrollmentStatus = 'ok' | 'notChecked' | 'pending' | 'noPlayers' | 'fewPlayers';

// `noData` until the first batch results land, or while the CAaaS answer loads, so "nothing is
// significant" isn't shown early.
export type ResultsSignificance = 'significant' | 'notSignificant' | 'noData';

// The attributes the Results and Details tab rules test. Values that only appear in copy
// live in `BannerContext` (bannerRegistry.ts).
export type ResultsBannerFacts = {
  state: ExperimentState;
  durationMet: boolean;
  significance: ResultsSignificance;
  ehd: boolean; // inside the early-harm window
  harmDetected: boolean;
  sufficientSample: boolean; // early-harm sample size
  srm: boolean;
  enrollment: EnrollmentStatus;
};

// Checked once per running Configs experiment on the Configs page.
export type ConfigsPageBannerFacts = {
  enrollment: EnrollmentStatus;
};

// `never` and `stale` (last read 48 hours or more ago) mean players may not be enrolling.
export type ConfigReadStatus = 'unknown' | 'never' | 'stale' | 'recent';

// The configuration step of experiment creation, for the chosen config.
export type ConfigurationStepBannerFacts = {
  configRead: ConfigReadStatus;
};

/**
 * The single place experiment-level significance is derived. With
 * `isExperimentSignificanceCaasEnabled`, it reads the CAaaS `ExperimentSignificance` metric
 * (`caasSignificance`), which counts built-in, ads and custom metrics. Otherwise, and whenever
 * that answer is unknown, it reads the batch results (`isExperimentStatsSig`), where only built-in
 * metrics count.
 */
export const getResultsSignificance = ({
  experiment,
  experimentVariantsResults,
  resultsSource,
  caasSignificance = 'unknown',
}: {
  experiment: ValidExperiment;
  experimentVariantsResults?: ValidExperimentVariantsResults;
  resultsSource?: ExperimentResultsSource;
  caasSignificance?: ExperimentSignificance;
}): ResultsSignificance => {
  // An empty batch response falls back to early-harm results, which carry no significance.
  if (
    resultsSource !== ExperimentResultsSource.Batch ||
    !experimentVariantsResults ||
    experimentVariantsResults.variantResults.size === 0
  ) {
    return 'noData';
  }

  // Waiting on CAaaS holds back the significance banners, so they don't switch once it answers.
  if (caasSignificance === 'pending') {
    return 'noData';
  }
  if (caasSignificance !== 'unknown') {
    return caasSignificance;
  }
  return isExperimentStatsSig({ experiment, experimentVariantsResults })
    ? 'significant'
    : 'notSignificant';
};

export const hasSufficientEarlyHarmSampleSize = (
  experimentVariantsResults?: ValidExperimentVariantsResults,
): boolean =>
  Array.from(experimentVariantsResults?.variantResults.values() ?? []).every((metricResults) =>
    Array.from(metricResults.values()).every(
      (metricResult) => metricResult.hasSufficientSampleSize,
    ),
  );
