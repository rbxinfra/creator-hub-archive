import type { ExperimentState } from '../../api/universeExperimentationClientEnums';
import { ExperimentResultsSource } from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperiment,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';
import { isExperimentStatsSig } from '../../utils/experimentProperties';

// `notChecked`: the check doesn't apply yet, or it failed. `pending`: the check is in flight.
export type EnrollmentStatus = 'ok' | 'notChecked' | 'pending' | 'noPlayers' | 'fewPlayers';

// `noData` until the first batch results land, so "nothing is significant" isn't shown early.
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

/**
 * The single place experiment-level significance is derived. It reads today's batch results
 * (`isExperimentStatsSig`), so only built-in metrics count. Replace it with the CAaaS
 * `ExperimentSignificance` metric once that exists.
 */
export const getResultsSignificance = ({
  experiment,
  experimentVariantsResults,
  resultsSource,
}: {
  experiment: ValidExperiment;
  experimentVariantsResults?: ValidExperimentVariantsResults;
  resultsSource?: ExperimentResultsSource;
}): ResultsSignificance => {
  // An empty batch response falls back to early-harm results, which carry no significance.
  if (
    resultsSource !== ExperimentResultsSource.Batch ||
    !experimentVariantsResults ||
    experimentVariantsResults.variantResults.size === 0
  ) {
    return 'noData';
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
