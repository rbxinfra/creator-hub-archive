import { LicenseType } from '@rbx/client-content-licensing-api/v1';
import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type LicenseTypeTranslationKeys = {
  summary: string;
  detail: string;
  tooltip: string;
};

const LICENSE_TYPE_TRANSLATION_KEYS: Record<LicenseType, LicenseTypeTranslationKeys> = {
  [LicenseType.FullExperience]: {
    summary: 'Label.LicenseTypeFullExperienceLicense',
    detail: 'Label.LicenseTypeFullExperience',
    tooltip: 'Label.TooltipFullExperienceLicense',
  },
  [LicenseType.CollaborationInExperienceSale]: {
    summary: 'Label.LicenseTypeCollaborationLicense',
    detail: 'Label.LicenseTypeCollaboration',
    tooltip: 'Label.TooltipCollaborationLicense',
  },
  [LicenseType.MarketplaceSale]: {
    summary: 'Label.LicenseTypeMarketplaceSaleLicense',
    detail: 'Label.LicenseTypeMarketplaceSale',
    tooltip: 'Label.TooltipMarketplaceSaleLicense',
  },
  [LicenseType.InternalLicense]: {
    summary: 'Label.LicenseTypeBadgeOnlyLicense',
    detail: 'Label.LicenseTypeBadgeOnly',
    tooltip: 'Label.TooltipBadgeOnlyLicense',
  },
};

export function getLicenseTypeTranslationKeys(
  licenseType: LicenseType | undefined,
): LicenseTypeTranslationKeys {
  return LICENSE_TYPE_TRANSLATION_KEYS[licenseType ?? LicenseType.FullExperience];
}

export function getLicenseTypeTooltipText(
  licenseType: LicenseType,
  translate: (key: string) => string,
  tPendingTranslation: TPendingTranslationFunction,
): string {
  if (licenseType === LicenseType.FullExperience) {
    return tPendingTranslation(
      'A full game license allows creators to use the IP in a way that is central to the game',
      'Tooltip explaining what a full experience license means',
      translationKey('Label.TooltipFullExperienceLicense', TranslationNamespace.Licenses),
    );
  }
  if (licenseType === LicenseType.CollaborationInExperienceSale) {
    return tPendingTranslation(
      'An in-game sales license allows creators to sell IP-based items within a game via designated sales products',
      'Tooltip explaining what a In-game sales license means',
      translationKey('Label.TooltipCollaborationLicense', TranslationNamespace.Licenses),
    );
  }
  if (licenseType === LicenseType.InternalLicense) {
    return tPendingTranslation(
      "A badge-only license can add an Official or Licensed badge to a creation. It doesn't include revenue share.",
      'Tooltip explaining what a badge-only license means. Official and Licensed are badge names',
      translationKey('Label.TooltipBadgeOnlyLicense', TranslationNamespace.Licenses),
    );
  }
  return tPendingTranslation(
    'A marketplace license allows creators to sell IP-based items on the Marketplace',
    'Tooltip explaining what a Avatar marketplace license means',
    translationKey('Label.TooltipMarketplaceSaleLicense', TranslationNamespace.Licenses),
  );
}

export function getLicenseTypeSummaryText(
  licenseType: LicenseType,
  translate: (key: string) => string,
  tPendingTranslation: TPendingTranslationFunction,
): string {
  if (licenseType === LicenseType.MarketplaceSale) {
    return tPendingTranslation(
      'Marketplace license',
      'Label for when we want to show the license type Avatar marketplace (as opposed to In-game sales or Full Experience)',
      translationKey('Label.LicenseTypeMarketplaceSaleLicense', TranslationNamespace.Licenses),
    );
  }
  if (licenseType === LicenseType.InternalLicense) {
    return tPendingTranslation(
      'Badge-only license',
      'Label for the license type of an agreement that only gives the creation a badge, such as Official or Licensed',
      translationKey('Label.LicenseTypeBadgeOnlyLicense', TranslationNamespace.Licenses),
    );
  }
  return translate(getLicenseTypeTranslationKeys(licenseType).summary);
}

export function getLicenseTypeDetailText(
  licenseType: LicenseType,
  translate: (key: string) => string,
  tPendingTranslation: TPendingTranslationFunction,
): string {
  if (licenseType === LicenseType.MarketplaceSale) {
    return tPendingTranslation(
      'Marketplace',
      'Short hand label for when we want to show the license type Avatar marketplace (as opposed to In-game sales or Full Experience)',
      translationKey('Label.LicenseTypeMarketplaceSale', TranslationNamespace.Licenses),
    );
  }
  if (licenseType === LicenseType.InternalLicense) {
    return tPendingTranslation(
      'Badge-only',
      'Short hand label for the license type of an agreement that only gives the creation a badge, such as Official or Licensed',
      translationKey('Label.LicenseTypeBadgeOnly', TranslationNamespace.Licenses),
    );
  }
  return translate(getLicenseTypeTranslationKeys(licenseType).detail);
}

/** Falls back to Full Experience when the API omits the license type. */
export function getEffectiveLicenseTypeForDisplay(
  licenseType: LicenseType | undefined,
): LicenseType {
  return licenseType ?? LicenseType.FullExperience;
}
