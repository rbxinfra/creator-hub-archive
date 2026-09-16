import type { GetManagedPricingSummaryResponse } from '@rbx/client-price-configuration-api/v1';

export type ExperimentEligibilityWarning =
  | {
      type: 'UnderThresholdToSchedule';
      minimumTransactionVolume: number;
    }
  | {
      type: 'UnderThresholdToStart';
      minimumTransactionVolume: number;
      cancellationDate: Date;
    };

type Params = {
  managedPricingSummary?: GetManagedPricingSummaryResponse;
  totalEnabledTransactionVolumeLast30Days?: number;
};

/**
 * Returns a warning when enabled products fall below the threshold for an eligible universe under certain conditions.
 */
export function getExperimentEligibilityWarning({
  managedPricingSummary,
  totalEnabledTransactionVolumeLast30Days,
}: Params): ExperimentEligibilityWarning | undefined {
  const experimentEligibility = managedPricingSummary?.experimentEligibility;
  if (
    experimentEligibility?.status !== 'Eligible' ||
    totalEnabledTransactionVolumeLast30Days === undefined
  ) {
    return undefined;
  }

  const currentEvent = managedPricingSummary?.experimentOverview?.currentEvent ?? null;

  // Case 1: The universe meets the total-volume schedule threshold, has no current event, and its enabled
  // products fall below the schedule threshold.
  if (currentEvent === null) {
    const minimumTransactionVolume =
      experimentEligibility.metadata.minimumTransactionVolumeLast30DaysToSchedule;

    return totalEnabledTransactionVolumeLast30Days < minimumTransactionVolume
      ? { type: 'UnderThresholdToSchedule', minimumTransactionVolume }
      : undefined;
  }

  // Case 2: The universe meets the total-volume schedule threshold, has an upcoming event, and its enabled
  // products fall below the start threshold.
  if (currentEvent.status === 'Upcoming') {
    const minimumTransactionVolume =
      experimentEligibility.metadata.minimumTransactionVolumeLast30DaysToStart;

    return totalEnabledTransactionVolumeLast30Days < minimumTransactionVolume
      ? {
          type: 'UnderThresholdToStart',
          minimumTransactionVolume,
          cancellationDate: currentEvent.startTime,
        }
      : undefined;
  }

  // Active events remain eligible regardless of total universe volume and do not warn.
  return undefined;
}
