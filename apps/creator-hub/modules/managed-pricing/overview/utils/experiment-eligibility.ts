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

type ExperimentEligibilityInfo = {
  severity: 'Info';
  type: Extract<ManagedPricingAlert, 'RecentlyCompletedTest'>;
  eventId: string;
};

type ExperimentEligibilityAlert =
  | ExperimentEligibilityWarning
  | ExperimentEligibilityError
  | ExperimentEligibilityInfo;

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
 * Returns the recently completed event ID when the universe doesn't have any active/upcoming test.
 */
function getRecentlyCompletedTestEventId(
  managedPricingSummary?: GetManagedPricingSummaryResponse,
): string | undefined {
  const currentEvent = managedPricingSummary?.experimentOverview?.currentEvent;
  const previousEvent = managedPricingSummary?.experimentOverview?.previousEvent;
  if (
    currentEvent?.status === 'Upcoming' ||
    currentEvent?.status === 'Active' ||
    previousEvent?.status !== 'Completed'
  ) {
    return undefined;
  }

  const timeSinceCompletion = Date.now() - previousEvent.endTime.getTime();
  return timeSinceCompletion >= 0 && timeSinceCompletion <= RECENTLY_COMPLETED_TEST_WINDOW_MS
    ? previousEvent.id
    : undefined;
}

/**
 * Returns the highest-priority eligibility alert for the current experiment state.
 * Cases:
 * 1. The universe was recently canceled for an insufficient volume reason. (Error)
 * 2. The universe recently completed a test and has no active or upcoming test. (Info)
 * 3. The universe meets the total-volume schedule threshold, has no current event, and its enabled
 *    products fall below the schedule threshold. (Warning)
 * 4. The universe meets the total-volume schedule threshold, has an upcoming event, and its enabled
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

  // Case 2: The universe has recently completed a test and doesn't have any active/upcoming.
  const recentlyCompletedTestEventId = getRecentlyCompletedTestEventId(managedPricingSummary);
  if (recentlyCompletedTestEventId !== undefined) {
    return {
      severity: 'Info',
      type: 'RecentlyCompletedTest',
      eventId: recentlyCompletedTestEventId,
    };
  }

  // If the universe is otherwise not eligible for an experiment, don't show anything.
  const experimentEligibility = managedPricingSummary?.experimentEligibility;
  if (
    experimentEligibility?.status !== 'Eligible' ||
    totalEnabledTransactionVolumeLast30Days === undefined
  ) {
    return undefined;
  }

  const currentEvent = managedPricingSummary?.experimentOverview?.currentEvent ?? null;

  // Case 3: The universe meets the total-volume schedule threshold, has no current event, and its enabled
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

  // Case 4: The universe meets the total-volume schedule threshold, has an upcoming event, and its enabled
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
    cancellationReason === undefined ||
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
