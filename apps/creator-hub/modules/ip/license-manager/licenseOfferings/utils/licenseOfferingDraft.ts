import { LicenseDurationType, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { MAX_LICENSE_DESCRIPTION_LENGTH, MAX_LICENSE_NAME_LENGTH } from '../../constants';
import { shouldRevShareOnActivation } from '../../ipListings/utils/shouldRevShareOnActivation';
import type { LicenseDurationBucket } from '../../utils/timeLimitedLicense';
import {
  LOCKED_COLLAB_OFFERING,
  OFFERING_FOLLOWUPS,
  OFFERING_IDS,
  OFFERING_KIND,
  type FollowupId,
  type LicenseDuration,
  type LicenseKind,
  type LicenseOfferingDraft,
  type OfferingId,
  type WizardStep,
  WIZARD_STEPS,
} from '../licenseOfferingsTypes';

const allOfferings = (isIncluded: boolean): Record<OfferingId, boolean> => ({
  'full-game': isIncluded,
  marketplace: isIncluded,
  'in-game': isIncluded,
});

const defaultFollowups = (): Record<FollowupId, boolean> => ({
  'allow-in-game-sales': true,
  'allow-marketplace-item-sales': true,
  'allow-reselling': true,
});

export const createEmptyDraft = (): LicenseOfferingDraft => ({
  name: '',
  description: '',
  licenseKind: undefined,
  includedOfferings: allOfferings(false),
  includedFollowups: defaultFollowups(),
  duration: undefined,
});

/** Offerings a creator can choose from for the license kind. */
export const getTermsOfferings = (kind: LicenseKind | undefined): OfferingId[] =>
  kind ? OFFERING_IDS.filter((id) => OFFERING_KIND[id] === kind) : [];

export const getIncludedOfferings = (draft: LicenseOfferingDraft): OfferingId[] =>
  OFFERING_IDS.filter((id) => draft.includedOfferings[id]);

const LICENSE_TYPE_BY_OFFERING: Record<OfferingId, LicenseType> = {
  'full-game': LicenseType.FullExperience,
  marketplace: LicenseType.MarketplaceSale,
  'in-game': LicenseType.CollaborationInExperienceSale,
};

/** The API license type each offering creates. */
export const getLicenseType = (id: OfferingId): LicenseType => LICENSE_TYPE_BY_OFFERING[id];

export const isOfferingLocked = (kind: LicenseKind | undefined, id: OfferingId) =>
  kind === 'collab' && id === LOCKED_COLLAB_OFFERING;

/** True when the duration is a time-limited bucket rather than perpetual. */
export const isTimeLimited = (
  duration: LicenseDuration | undefined,
): duration is LicenseDurationBucket => typeof duration === 'number';

/** The API duration type the draft's duration maps to. */
export const getLicenseDurationType = (draft: LicenseOfferingDraft): LicenseDurationType =>
  isTimeLimited(draft.duration) ? LicenseDurationType.TimeLimited : LicenseDurationType.Perpetual;

/** Time-limited licenses always collect revenue share on activation, so that follow-up is locked on. */
export const isFollowupLocked = (draft: LicenseOfferingDraft, followupId: FollowupId): boolean =>
  followupId === 'allow-in-game-sales' &&
  shouldRevShareOnActivation({ durationType: getLicenseDurationType(draft) });

/** A follow-up's effective value: on when locked, otherwise the draft's choice. */
export const isFollowupChecked = (draft: LicenseOfferingDraft, followupId: FollowupId): boolean =>
  isFollowupLocked(draft, followupId) || draft.includedFollowups[followupId];

/** Switching kind drops offerings and follow-ups from the other kind. */
export const selectLicenseKind = (
  draft: LicenseOfferingDraft,
  kind: LicenseKind,
): LicenseOfferingDraft => {
  if (draft.licenseKind === kind) {
    return draft;
  }
  const includedOfferings = allOfferings(false);
  const includedFollowups = { ...draft.includedFollowups };
  OFFERING_IDS.forEach((id) => {
    if (OFFERING_KIND[id] === kind) {
      includedOfferings[id] = isOfferingLocked(kind, id) || draft.includedOfferings[id];
      return;
    }
    OFFERING_FOLLOWUPS[id].forEach((followup) => {
      includedFollowups[followup] = false;
    });
  });
  return { ...draft, licenseKind: kind, includedOfferings, includedFollowups };
};

/** Sets one follow-up; the offering it belongs to is not changed. */
export const setFollowupIncluded = (
  draft: LicenseOfferingDraft,
  followupId: FollowupId,
  isIncluded: boolean,
): LicenseOfferingDraft => ({
  ...draft,
  includedFollowups: { ...draft.includedFollowups, [followupId]: isIncluded },
});

/**
 * Turning an offering on turns its follow-ups on; turning it off clears them.
 * When multiple offerings are not allowed, turning one on turns off every other unlocked offering.
 */
export const setOfferingIncluded = (
  draft: LicenseOfferingDraft,
  id: OfferingId,
  isIncluded: boolean,
  allowMultipleOfferings: boolean,
): LicenseOfferingDraft => {
  if (isOfferingLocked(draft.licenseKind, id)) {
    return draft;
  }
  const updated = applyOfferingIncluded(draft, id, isIncluded);
  if (!isIncluded || allowMultipleOfferings) {
    return updated;
  }
  return turnOffOtherOfferings(updated, id);
};

/** Sets one offering and its follow-ups to the same value. */
const applyOfferingIncluded = (
  draft: LicenseOfferingDraft,
  id: OfferingId,
  isIncluded: boolean,
): LicenseOfferingDraft => {
  const includedFollowups = { ...draft.includedFollowups };
  OFFERING_FOLLOWUPS[id].forEach((followup) => {
    includedFollowups[followup] = isIncluded;
  });
  return {
    ...draft,
    includedOfferings: { ...draft.includedOfferings, [id]: isIncluded },
    includedFollowups,
  };
};

/** Turns off each other included offering that is not locked, along with its follow-ups. */
const turnOffOtherOfferings = (draft: LicenseOfferingDraft, id: OfferingId): LicenseOfferingDraft =>
  OFFERING_IDS.filter((otherId) => isTurnableOffOther(draft, id, otherId)).reduce(
    (current, otherId) => applyOfferingIncluded(current, otherId, false),
    draft,
  );

/** Whether another offering is included and can be turned off by selecting `id`. */
const isTurnableOffOther = (
  draft: LicenseOfferingDraft,
  id: OfferingId,
  otherId: OfferingId,
): boolean =>
  otherId !== id &&
  draft.includedOfferings[otherId] &&
  !isOfferingLocked(draft.licenseKind, otherId);

const isFilledWithin = (value: string, maxLength: number): boolean =>
  value.trim() !== '' && value.trim().length <= maxLength;

/** Whether the required fields of a wizard step are filled. */
export const isWizardStepComplete = (draft: LicenseOfferingDraft, step: WizardStep): boolean => {
  switch (step) {
    case 'details':
      return (
        isFilledWithin(draft.name, MAX_LICENSE_NAME_LENGTH) &&
        isFilledWithin(draft.description, MAX_LICENSE_DESCRIPTION_LENGTH)
      );
    case 'terms':
      return (
        draft.licenseKind !== undefined &&
        getIncludedOfferings(draft).length > 0 &&
        draft.duration !== undefined
      );
    default: {
      const unhandled: never = step;
      throw new Error(`Unhandled wizard step: ${String(unhandled)}`);
    }
  }
};

/** Every wizard step is complete. */
export const isDraftComplete = (draft: LicenseOfferingDraft): boolean =>
  WIZARD_STEPS.every((step) => isWizardStepComplete(draft, step));
