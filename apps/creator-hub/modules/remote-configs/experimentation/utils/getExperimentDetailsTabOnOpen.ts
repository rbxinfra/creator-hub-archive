import type { ValidExperimentStateInfo } from '../../api/validExperimentationTypes';
import { ExperimentDetailsTab, ExperimentUIStatus } from '../types/UIEnums';
import { isExperimentInEarlyHarmDefaultTabPeriod } from './earlyHarmWindow';

/**
 * The details tab an experiment's row opens. With the Early harm detection tab, a running
 * experiment opens it for its first `EARLY_HARM_DEFAULT_TAB_HRS`, and Results after that.
 */
const getExperimentDetailsTabOnOpen = (
  experiment: ValidExperimentStateInfo,
  uiStatus: ExperimentUIStatus,
  isEhdTabEnabled: boolean,
  now: number = Date.now(),
): ExperimentDetailsTab | undefined => {
  if (uiStatus === ExperimentUIStatus.DecisionNeeded || uiStatus === ExperimentUIStatus.Completed) {
    return ExperimentDetailsTab.Results;
  }
  if (isEhdTabEnabled && uiStatus === ExperimentUIStatus.Running) {
    return isExperimentInEarlyHarmDefaultTabPeriod(experiment, now)
      ? ExperimentDetailsTab.EarlyHarmDetection
      : ExperimentDetailsTab.Results;
  }
  return undefined;
};

export default getExperimentDetailsTabOnOpen;
