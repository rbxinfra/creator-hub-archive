import type { HydratedAgreementWithHydratedTargetsResponse } from '@rbx/client-content-licensing-api/v1';
import {
  AgreementStatus,
  AgreementTransition,
  LicenseDurationType,
} from '@rbx/client-content-licensing-api/v1';

const ACCEPTABLE_OFFER_STATUSES: ReadonlySet<AgreementStatus> = new Set([AgreementStatus.Pending]);

/**
 * Whether a creator can accept this agreement as a rights-holder offer.
 * Offers only exist for perpetual licenses, and a rejected dispute returns the agreement to
 * Pending, so dispute history does not block acceptance.
 */
export const isCreatorAcceptableOffer = (
  agreement: HydratedAgreementWithHydratedTargetsResponse,
): boolean => {
  if (agreement.license?.licenseDuration?.durationType === LicenseDurationType.TimeLimited) {
    return false;
  }
  if (agreement.status == null || !ACCEPTABLE_OFFER_STATUSES.has(agreement.status)) {
    return false;
  }
  return (
    agreement.activityLog?.some((activity) => activity.transition === AgreementTransition.Offer) ??
    false
  );
};
