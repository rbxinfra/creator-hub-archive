import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { AnalyticsQueryGatewayAPIQueryResult } from '@modules/clients/analytics/analyticsQueryGateway';
import {
  ExperimentProductType,
  ExperimentState,
} from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import type { ConfigReadStatus, EnrollmentStatus } from '../banners/bannerFacts';

export const ENROLLMENT_WARNING_DELAY_MS = 48 * 60 * 60 * 1000;

type RunningConfigsExperiment = Extract<
  ValidExperiment,
  { experimentType: ExperimentProductType.Configs; state: ExperimentState.Running }
>;

// Stopped experiments are excluded: the setup guidance only applies while the experiment can
// still enroll players.
export const isRunningConfigsExperiment = (
  experiment?: ValidExperiment,
): experiment is RunningConfigsExperiment =>
  experiment?.experimentType === ExperimentProductType.Configs &&
  experiment.state === ExperimentState.Running;

export const hasRunForEnrollmentWarning = (experiment?: ValidExperiment, now = Date.now()) =>
  isRunningConfigsExperiment(experiment) &&
  now - experiment.startedTime.getTime() >= ENROLLMENT_WARNING_DELAY_MS;

/**
 * Classifies a finished enrollment check. Unavailable or malformed data is `notChecked`, never
 * zero players. The hook adds `pending` while the check is in flight.
 */
export const getExperimentEnrollmentStatus = ({
  experiment,
  enrollment,
  configAccess,
  now = Date.now(),
}: {
  experiment?: ValidExperiment;
  enrollment?: AnalyticsQueryGatewayAPIQueryResult | null;
  // An absent object means metadata was not loaded, not that the config was never read.
  configAccess?: { lastAccessedTime?: string };
  now?: number;
}): Exclude<EnrollmentStatus, 'pending'> => {
  if (!isRunningConfigsExperiment(experiment) || !hasRunForEnrollmentWarning(experiment, now)) {
    return 'notChecked';
  }

  if (enrollment?.values) {
    const counts = new Map(experiment.variants.map((variant) => [variant.label, 0]));
    for (const series of enrollment.values) {
      const label = series.breakdownValue?.find(
        ({ dimension }) => dimension === RAQIV2Dimension.ExperimentVariant,
      )?.value;
      if (!label || !counts.has(label) || !series.dataPoints?.length) {
        return 'notChecked';
      }
      for (const { value } of series.dataPoints) {
        if (value == null || !Number.isFinite(value) || value < 0) {
          return 'notChecked';
        }
        counts.set(label, (counts.get(label) ?? 0) + value);
      }
    }
    if (counts.size === 0) {
      return 'notChecked';
    }
    const values = Array.from(counts.values());
    if (values.every((count) => count === 0)) {
      return 'noPlayers';
    }
    // Positive enrollment is stronger evidence of config access than cached metadata.
    return values.some((count) => count <= 1) ? 'fewPlayers' : 'ok';
  }

  if (configAccess) {
    const lastAccessed = configAccess.lastAccessedTime;
    if (!lastAccessed || new Date(lastAccessed).getTime() < experiment.startedTime.getTime()) {
      return 'noPlayers';
    }
  }
  return 'notChecked';
};

// Whether the config chosen during creation has been read recently. `unknown` while its metadata
// isn't loaded or the timestamp can't be parsed.
export const getConfigReadStatus = (
  configAccess: { lastAccessedTime?: string } | undefined,
  now = Date.now(),
): ConfigReadStatus => {
  if (!configAccess) {
    return 'unknown';
  }
  if (!configAccess.lastAccessedTime) {
    return 'never';
  }
  const lastAccessed = new Date(configAccess.lastAccessedTime).getTime();
  if (Number.isNaN(lastAccessed)) {
    return 'unknown';
  }
  return now - lastAccessed >= ENROLLMENT_WARNING_DELAY_MS ? 'stale' : 'recent';
};
