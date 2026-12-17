import { ExperimentState } from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperiment,
  ValidExperimentStateInfo,
} from '../../api/validExperimentationTypes';
import { getExperimentStartedTime } from '../../utils/experimentProperties';
import {
  EARLY_HARM_DEFAULT_TAB_HRS,
  EARLY_HARM_WINDOW_HRS,
} from '../constants/earlyHarmAnalysisDefaults';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Whether a running experiment is inside its Early Harm Detection window, the first
 * `EARLY_HARM_WINDOW_HRS` after it started. Stopping an experiment closes the window in IXP, so
 * only running experiments count.
 */
export const isExperimentInEarlyHarmWindow = (
  experiment: ValidExperimentStateInfo,
  now: number = Date.now(),
): boolean => isRunningForUnder(experiment, EARLY_HARM_WINDOW_HRS, now);

/**
 * Whether a running experiment's details page should open on the Early harm detection tab: its
 * first `EARLY_HARM_DEFAULT_TAB_HRS`, before daily results matter.
 */
export const isExperimentInEarlyHarmDefaultTabPeriod = (
  experiment: ValidExperimentStateInfo,
  now: number = Date.now(),
): boolean => isRunningForUnder(experiment, EARLY_HARM_DEFAULT_TAB_HRS, now);

function isRunningForUnder(experiment: ValidExperimentStateInfo, hours: number, now: number) {
  if (experiment.state !== ExperimentState.Running) {
    return false;
  }
  const startedTime = getExperimentStartedTime(experiment);
  if (!startedTime) {
    return false;
  }
  const elapsedMs = now - startedTime.getTime();
  return elapsedMs >= 0 && elapsedMs < hours * HOUR_MS;
}

/** When a running experiment's Early Harm Detection window ends, if it's still open. */
export const getEarlyHarmWindowEndTime = (
  experiment: ValidExperiment,
  now: number = Date.now(),
): number | undefined => {
  const startedTime = getExperimentStartedTime(experiment);
  if (!startedTime || !isExperimentInEarlyHarmWindow(experiment, now)) {
    return undefined;
  }
  return startedTime.getTime() + EARLY_HARM_WINDOW_HRS * HOUR_MS;
};

/**
 * Whether a completed or cancelled experiment stopped inside its Early Harm Detection window. IXP
 * closes the window at the stop, so its early harm results cover the whole time it ran.
 */
export const wasExperimentStoppedInEarlyHarmWindow = (experiment: ValidExperiment): boolean => {
  if (
    experiment.state !== ExperimentState.Completed &&
    experiment.state !== ExperimentState.Cancelled
  ) {
    return false;
  }
  const ranMs = experiment.stoppedTime.getTime() - experiment.startedTime.getTime();
  return ranMs >= 0 && ranMs < EARLY_HARM_WINDOW_HRS * HOUR_MS;
};
