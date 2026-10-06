import {
  DisputeReason,
  type AgreementResponse,
  type HydratedAgreementWithHydratedTargetsResponse,
} from '@rbx/client-content-licensing-api/v1';
import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/**
 * Hard-coded value that represents the maximum allowed number of disputes against an
 * IPH-offered license before it becomes unsuccessful. This should match the unexposed
 * backend value found here:
 *
 * Roblox/rights repo > services/rights-management-api/configs/config.yaml
 * # Agreement disputes
 * max_agreement_disputes: 2
 */
export const MAX_DISPUTE_ATTEMPTS = 2;

const disputeReasonToLabelKey: Partial<Record<DisputeReason, string>> = {
  [DisputeReason.FairUse]: 'Label.DisputeReasonFairUse',
  [DisputeReason.IPNotUsed]: 'Label.DisputeReasonNotUsingIP',
  [DisputeReason.IPRemoved]: 'Label.DisputeReasonIPRemoved',
};

/**
 * Get the translation key corresponding to the latest dispute reason. Otherwise, unknown.
 */
export const getLatestDisputeReasonLabelKey = (
  agreement: AgreementResponse | HydratedAgreementWithHydratedTargetsResponse,
) => {
  const disputeReasons = agreement.disputeReasons ?? [];
  const reason = disputeReasons[disputeReasons.length - 1] as DisputeReason | undefined;
  return reason ? (disputeReasonToLabelKey[reason] ?? 'Label.Unknown') : 'Label.Unknown';
};

export const isNextDisputeFinal = (
  agreement: AgreementResponse | HydratedAgreementWithHydratedTargetsResponse,
) => {
  const disputeReasons = agreement.disputeReasons ?? [];
  return disputeReasons.length + 1 === MAX_DISPUTE_ATTEMPTS;
};

export const getReasonFromString = (key: string): string => {
  if (
    key === DisputeReason.FairUse ||
    key === DisputeReason.IPNotUsed ||
    key === DisputeReason.IPRemoved
  ) {
    return disputeReasonToLabelKey[key] ?? 'Label.Unknown';
  }
  return 'Label.Unknown';
};

export const translateDisputeReasonKey = (
  key: string,
  translate: (translationKeyValue: string) => string,
  tPendingTranslation: TPendingTranslationFunction,
): string => {
  if (key === 'Label.DisputeReasonFairUse') {
    return tPendingTranslation(
      'My use of the content is authorized',
      'Dispute reason for authorized use of licensed content.',
      translationKey('Label.DisputeReasonFairUse', TranslationNamespace.AgreementsManager),
    );
  }
  if (key === 'Label.DisputeReasonNotUsingIP') {
    return tPendingTranslation(
      'My creation does not use this IP',
      'Dispute reason when a creation does not use IP.',
      translationKey('Label.DisputeReasonNotUsingIP', TranslationNamespace.AgreementsManager),
    );
  }
  return translate(key);
};
