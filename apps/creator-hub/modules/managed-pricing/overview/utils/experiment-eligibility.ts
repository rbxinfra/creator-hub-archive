import type {
  GetManagedPricingSummaryResponse,
  ManagedPricingEventCancellationReason,
} from '@rbx/client-price-configuration-api/v1';
import {
  MILLISECONDS_PER_DAY,
  RECENTLY_CANCELLED_TEST_WINDOW_DAYS,
  RECENTLY_COMPLETED_COOLDOWN_TEST_WINDOW_DAYS,
} from '../constants';
import type { ManagedPricingAlert } from '../types';

type ExperimentEligibilityWarning =
  | {
      severity: 'Warning';
      type: Extract<ManagedPricingAlert, 'UnderThresholdToSchedule'>;
      minimumTransactionVolume: number;
    }
  | {
      severity: 'Warning';
      type: Extract<ManagedPricingAlert, 'UnderThresholdToStart'>;
      minimumTransactionVolume: number;
      cancellationDate: Date;
    };

type ExperimentEligibilityError = {
  severity: 'Error';
  type: Extract<ManagedPricingAlert, 'CanceledDueToInsufficientVolume'>;
  eventId: string;
  minimumTransactionVolume: number;
};

type ExperimentEligibilityAlert = ExperimentEligibilityWarning | ExperimentEligibilityError;

type Params = {
  managedPricingSummary?: GetManagedPricingSummaryResponse;
  totalEnabledTransactionVolumeLast30Days?: number;
};

const RECENTLY_COMPLETED_TEST_WINDOW_MS =
  RECENTLY_COMPLETED_COOLDOWN_TEST_WINDOW_DAYS * MILLISECONDS_PER_DAY;

const RECENTLY_CANCELLED_TEST_WINDOW_MS =
  RECENTLY_CANCELLED_TEST_WINDOW_DAYS * MILLISECONDS_PER_DAY;

/** Reasons for insufficient volume cancellation */
const INSUFFICIENT_VOLUME_CANCELLATION_REASONS = new Set<ManagedPricingEventCancellationReason>([
  'InsufficientProductTransactionVolume',
  'NoEnabledProducts',
  'NoEligibleProducts',
]);

/**
 * Cooldown mechanism to prevent scheduling warnings from being shown for recently completed tests.
 * Returns true if the universe has recently completed a test and doesn't have any active/upcoming.
 */
function hasRecentlyCompletedTest(managedPricingSummary?: GetManagedPricingSummaryResponse) {
  const currentEvent = managedPricingSummary?.experimentOverview?.currentEvent;
  const previousEvent = managedPricingSummary?.experimentOverview?.previousEvent;
  if (
    currentEvent?.status === 'Upcoming' ||
    currentEvent?.status === 'Active' ||
    previousEvent?.status !== 'Completed'
  ) {
    return false;
  }

  const timeSinceCompletion = Date.now() - previousEvent.endTime.getTime();
  return timeSinceCompletion >= 0 && timeSinceCompletion <= RECENTLY_COMPLETED_TEST_WINDOW_MS;
}

/**
 * Returns the highest-priority eligibility alert for the current experiment state.
 * Cases:
 * 1. The universe was recently canceled for an insufficient volume reason. (Error)
 * 2. The universe meets the total-volume schedule threshold, has no current event, and its enabled
 *    products fall below the schedule threshold. (Warning)
 * 3. The universe meets the total-volume schedule threshold, has an upcoming event, and its enabled
 *    products fall below the start threshold. (Warning)
 */
export function getExperimentEligibilityAlert({
  managedPricingSummary,
  totalEnabledTransactionVolumeLast30Days,
}: Params): ExperimentEligibilityAlert | undefined {
  // Case 1: The universe was recently canceled for an insufficient volume reason.
  const cancellationError = getRecentCancellationEligibilityError(managedPricingSummary);
  if (cancellationError !== undefined) {
    return cancellationError;
  }

  // If the universe is not eligible for an experiment, don't show anything.
  const experimentEligibility = managedPricingSummary?.experimentEligibility;
  if (
    experimentEligibility?.status !== 'Eligible' ||
    totalEnabledTransactionVolumeLast30Days === undefined
  ) {
    return undefined;
  }

  // If the universe has recently completed a test and doesn't have any active/upcoming, don't show anything.
  if (hasRecentlyCompletedTest(managedPricingSummary)) {
    return undefined;
  }

  const currentEvent = managedPricingSummary?.experimentOverview?.currentEvent ?? null;

  // Case 2: The universe meets the total-volume schedule threshold, has no current event, and its enabled
  // products fall below the schedule threshold.
  if (currentEvent === null || currentEvent.status === 'Cancelled') {
    const minimumTransactionVolume =
      experimentEligibility.metadata.minimumTransactionVolumeLast30DaysToSchedule;

    return totalEnabledTransactionVolumeLast30Days < minimumTransactionVolume
      ? {
          severity: 'Warning',
          type: 'UnderThresholdToSchedule',
          minimumTransactionVolume,
        }
      : undefined;
  }

  // Case 3: The universe meets the total-volume schedule threshold, has an upcoming event, and its enabled
  // products fall below the start threshold.
  if (currentEvent.status === 'Upcoming') {
    const minimumTransactionVolume =
      experimentEligibility.metadata.minimumTransactionVolumeLast30DaysToStart;

    return totalEnabledTransactionVolumeLast30Days < minimumTransactionVolume
      ? {
          severity: 'Warning',
          type: 'UnderThresholdToStart',
          minimumTransactionVolume,
          cancellationDate: currentEvent.startTime,
        }
      : undefined;
  }

  // Active events remain eligible regardless of total universe volume and do not warn.
  return undefined;
}

/**
 * Returns an error when a scheduled test was canceled for an eligibility-related reason.
 */
function getRecentCancellationEligibilityError(
  managedPricingSummary?: GetManagedPricingSummaryResponse,
): ExperimentEligibilityError | undefined {
  if (managedPricingSummary === undefined) {
    return undefined;
  }

  const currentEvent = managedPricingSummary.experimentOverview?.currentEvent;
  if (currentEvent?.status !== 'Cancelled') {
    return undefined;
  }

  const { cancellationReason } = currentEvent;
  if (
    cancellationReason == null ||
    !INSUFFICIENT_VOLUME_CANCELLATION_REASONS.has(cancellationReason)
  ) {
    return undefined;
  }

  // Right now, start time is always set and end time may not be for cancelled events. If an end time does not exist,
  // assume this was cancelled on event start.
  const cancellationTime = currentEvent.endTime ?? currentEvent.startTime;
  const timeSinceCancellation = Date.now() - cancellationTime.getTime();
  if (timeSinceCancellation < 0 || timeSinceCancellation > RECENTLY_CANCELLED_TEST_WINDOW_MS) {
    return undefined;
  }

  return {
    severity: 'Error',
    type: 'CanceledDueToInsufficientVolume',
    eventId: currentEvent.id,
    minimumTransactionVolume:
      managedPricingSummary.experimentEligibility.metadata
        .minimumTransactionVolumeLast30DaysToStart,
  };
}
