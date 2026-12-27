import { CancellationReason } from '@rbx/client-content-licensing-api/v1';

const cancellationReasonToLabelKey: Partial<Record<CancellationReason, string>> = {
  [CancellationReason.NoLongerPlanningToUseIp]: 'Label.NoLongerInterested',
  [CancellationReason.NotReadyForProposedDates]: 'Label.NotReadyByProposedDates',
};

/**
 * Maps API {@link CancellationReason} values to i18n label keys shown in the product.
 */
const getCancellationReasonLabelKey = (reason: CancellationReason): string => {
  return cancellationReasonToLabelKey[reason] ?? 'Label.Unknown';
};

const isCancellationReason = (value: string): value is CancellationReason =>
  Object.values<string>(CancellationReason).includes(value);

export const resolveCancellationNotesToLabelKey = (raw: string | undefined | null): string => {
  if (!raw) {
    return 'Label.Unknown';
  }
  if (isCancellationReason(raw)) {
    return getCancellationReasonLabelKey(raw);
  }
  return 'Label.Unknown';
};
