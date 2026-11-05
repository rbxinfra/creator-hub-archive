import {
  MAX_ENFORCEMENT_SELECTIONS,
  MAX_LICENSING_SELECTIONS,
  UnifiedMatchesActionDisabledReason,
  type UnifiedMatchesActionAvailability,
  type UnifiedMatchesSelectionItem,
} from './types';

const unavailable = (
  disabledReason: UnifiedMatchesActionDisabledReason,
): UnifiedMatchesActionAvailability => ({
  isAvailable: false,
  disabledReason,
});

export const getEnforcementAvailability = (
  selections: readonly UnifiedMatchesSelectionItem[],
): UnifiedMatchesActionAvailability => {
  if (selections.length === 0) {
    return unavailable(UnifiedMatchesActionDisabledReason.NoSelection);
  }

  if (selections.length > MAX_ENFORCEMENT_SELECTIONS) {
    return unavailable(UnifiedMatchesActionDisabledReason.SelectionLimitExceeded);
  }

  if (selections.some((selection) => !selection.isEnforcementEligible)) {
    return unavailable(UnifiedMatchesActionDisabledReason.ContainsIneligibleItems);
  }

  return { isAvailable: true };
};

export const getLicensingAvailability = (
  selections: readonly UnifiedMatchesSelectionItem[],
): UnifiedMatchesActionAvailability => {
  if (selections.length === 0) {
    return unavailable(UnifiedMatchesActionDisabledReason.NoSelection);
  }

  if (selections.length > MAX_LICENSING_SELECTIONS) {
    return unavailable(UnifiedMatchesActionDisabledReason.SelectionLimitExceeded);
  }

  if (selections.some((selection) => !selection.isLicensingEligible)) {
    return unavailable(UnifiedMatchesActionDisabledReason.ContainsIneligibleItems);
  }

  if (selections.some((selection) => !selection.ipFamilyId)) {
    return unavailable(UnifiedMatchesActionDisabledReason.MissingIpFamily);
  }

  if (new Set(selections.map(({ ipFamilyId }) => ipFamilyId)).size > 1) {
    return unavailable(UnifiedMatchesActionDisabledReason.MixedIpFamilies);
  }

  return { isAvailable: true };
};
