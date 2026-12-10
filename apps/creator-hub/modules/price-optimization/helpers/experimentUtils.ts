import { ExperimentState } from '@rbx/client-price-experimentation-api/v1';

/**
 * @param experimentState
 * @returns Whether experiment is in a polling state
 */
export const isExperimentPolling = (experimentState?: ExperimentState): boolean => {
  if (!experimentState) {
    return false;
  }

  return (
    experimentState === ExperimentState.PriceRevertingWithCompletion ||
    experimentState === ExperimentState.HoldoutCompleting
  );
};

/**
 * @param experimentState
 * @returns Whether the experiment is ongoing/active (excludes completed, failed, cancelled, and unstarted experiments)
 */
export const isOngoingExperiment = (experimentState?: ExperimentState): boolean => {
  if (!experimentState) {
    return false;
  }

  return (
    experimentState !== ExperimentState.Completed &&
    experimentState !== ExperimentState.Failed &&
    experimentState !== ExperimentState.Cancelled &&
    experimentState !== ExperimentState.Created
  );
};
