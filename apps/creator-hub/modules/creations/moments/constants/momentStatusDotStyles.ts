import { MomentCreationStatus } from '../types/MomentCreation';
import type { RemovedMomentViolationState } from '../types/MomentCreation';

export const MOMENT_STATUS_DOT_CLASS: Record<
  Exclude<MomentCreationStatus, typeof MomentCreationStatus.REMOVED>,
  string
> = {
  [MomentCreationStatus.ACTIVE]: 'bg-system-success',
  [MomentCreationStatus.PENDING]: 'bg-system-warning',
  [MomentCreationStatus.DRAFT]: 'bg-surface-300',
};

/** Removed tab rows are colored by their violation state instead of their moment status. */
export const REMOVED_MOMENT_STATUS_DOT_CLASS: Record<RemovedMomentViolationState, string> = {
  VIOLATION_STATE_INITIATED: 'bg-system-alert',
  VIOLATION_STATE_APPEAL_ACTIVE: 'bg-system-warning',
  VIOLATION_STATE_APPEAL_ACCEPTED: 'bg-system-success',
  VIOLATION_STATE_APPEAL_DENIED: 'bg-system-alert',
};
