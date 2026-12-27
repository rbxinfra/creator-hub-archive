import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { FollowupId, LicenseKind, OfferingId, WizardStep } from '../licenseOfferingsTypes';
type LabelWithDescription = { label: string; description: string };

/** Translated labels for every license offering option, shared by the library, detail, and wizard. */
const useLicenseOfferingLabels = () => {
  const translation = useTranslation();
  const { translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);

  return useMemo(() => {
    const licenseKinds: Record<LicenseKind, LabelWithDescription> = {
      ip: {
        label: tPendingTranslation(
          'IP License',
          'License kind option',
          translationKey('Label.IpLicenseKind', TranslationNamespace.Licenses),
        ),
        description: tPendingTranslation(
          'Creators use your IP as the singular theme in their creation.',
          'Description of the IP license kind',
          translationKey('Description.IpLicenseKind', TranslationNamespace.Licenses),
        ),
      },
      collab: {
        label: tPendingTranslation(
          'Collab License',
          'License kind option',
          translationKey('Label.CollabLicenseKind', TranslationNamespace.Licenses),
        ),
        description: tPendingTranslation(
          'Creators use your IP along with their own IP.',
          'Description of the collaboration license kind',
          translationKey('Description.CollabLicenseKind', TranslationNamespace.Licenses),
        ),
      },
    };

    const offerings: Record<OfferingId, LabelWithDescription> = {
      'full-game': {
        label: tPendingTranslation(
          'Full game',
          'Title for the license type that applies IP usage and revenue share to a full game.',
          translationKey('Label.FullGame', TranslationNamespace.AgreementsManager),
        ),
        description: tPendingTranslation(
          'Full game with your IP in the gameplay, storyline, or other crucial parts of the game.',
          'Description of the full game offering',
          translationKey('Description.OfferingFullGame', TranslationNamespace.Licenses),
        ),
      },
      marketplace: {
        label: tPendingTranslation(
          'Marketplace',
          'Shorthand label for "Avatar marketplace license type"',
          translationKey('Label.MarketplaceSale', TranslationNamespace.AgreementsManager),
        ),
        description: tPendingTranslation(
          'Creators can sell IP-based items to users on Marketplace including games that enable Marketplace sales.',
          'Description for the Avatar Marketplace sale location option.',
          translationKey(
            'Description.SaleLocationAvatarMarketplace',
            TranslationNamespace.AgreementsManager,
          ),
        ),
      },
      'in-game': {
        label: tPendingTranslation(
          'In-game',
          'Title for the sale location where IP-based items are sold inside a game.',
          translationKey('Label.InGame', TranslationNamespace.AgreementsManager),
        ),
        description: tPendingTranslation(
          'Creators can sell IP-based items in-game.',
          'Description for the in-game sale location option.',
          translationKey('Description.SaleLocationInGame', TranslationNamespace.AgreementsManager),
        ),
      },
    };

    const followups: Record<FollowupId, { label: string }> = {
      'allow-in-game-sales': {
        label: tPendingTranslation(
          'Collect revenue share on activation',
          'Full game follow-up option that starts revenue share when the license activates',
          translationKey('Label.CollectRevShareOnActivation', TranslationNamespace.Licenses),
        ),
      },
      'allow-marketplace-item-sales': {
        label: tPendingTranslation(
          'Allow marketplace item sales in game',
          'Full game follow-up option',
          translationKey('Label.AllowMarketplaceSalesInGame', TranslationNamespace.Licenses),
        ),
      },
      'allow-reselling': {
        label: tPendingTranslation(
          'Allow re-selling of items',
          'Marketplace follow-up option',
          translationKey('Label.AllowReselling', TranslationNamespace.Licenses),
        ),
      },
    };

    const terms = {
      typeOfLicense: translateWithNamespace(
        TranslationNamespace.AgreementsManager,
        'Label.LicenseType',
      ),
      whatCreatorsCanBuild: tPendingTranslation(
        'What creators can build',
        'Heading for the offerings a license includes',
        translationKey('Label.WhatCreatorsCanBuild', TranslationNamespace.Licenses),
      ),
      licenseDuration: translateWithNamespace(
        TranslationNamespace.AgreementsManager,
        'Label.Duration',
      ),
      selectAnOption: tPendingTranslation(
        'Select an option',
        'Placeholder for an empty dropdown',
        translationKey('Label.SelectAnOption', TranslationNamespace.Licenses),
      ),
    };

    const steps: Record<WizardStep, string> = {
      details: translateWithNamespace(
        TranslationNamespace.AgreementsManager,
        'Heading.LicenseDetails',
      ),
      terms: tPendingTranslation(
        'License terms',
        'Heading for the section where a rights holder sets the terms of a license.',
        translationKey('Heading.LicenseTerms', TranslationNamespace.AgreementsManager),
      ),
    };

    return {
      licenseKinds,
      offerings,
      followups,
      terms,
      steps,
    };
  }, [translateWithNamespace, tPendingTranslation]);
};

export type LicenseOfferingLabels = ReturnType<typeof useLicenseOfferingLabels>;

export default useLicenseOfferingLabels;
