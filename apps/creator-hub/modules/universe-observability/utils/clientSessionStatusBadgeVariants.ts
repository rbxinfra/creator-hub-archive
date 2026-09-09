import type { TStatusBadgeVariant } from '@rbx/foundation-ui';
import { ClientSessionExitReason } from '../types/ClientSessionExitReason';
import { MISSING_VALUE_PLACEHOLDER } from './clientSessionFormatters';

const MISSING_STATUS_BADGE_VARIANT: TStatusBadgeVariant = 'Standard';

export const CLIENT_SESSION_STATUS_BADGE_VARIANTS = {
  [ClientSessionExitReason.Active]: 'Success',
  [ClientSessionExitReason.Ended]: 'Standard',
  [ClientSessionExitReason.Crashed]: 'Alert',
} as const satisfies Record<ClientSessionExitReason, TStatusBadgeVariant>;

export const getClientSessionStatusBadge = (
  exitReason: ClientSessionExitReason | null,
  labels: Record<ClientSessionExitReason, string>,
): { readonly label: string; readonly variant: TStatusBadgeVariant } => {
  if (exitReason == null) {
    return { label: MISSING_VALUE_PLACEHOLDER, variant: MISSING_STATUS_BADGE_VARIANT };
  }

  return {
    label: labels[exitReason],
    variant: CLIENT_SESSION_STATUS_BADGE_VARIANTS[exitReason],
  };
};
