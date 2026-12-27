import { useTranslation } from '@rbx/intl';
import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

export function getAgenticAccessNavigationCopy(tPendingTranslation: TPendingTranslationFunction) {
  return {
    title: tPendingTranslation(
      'Agentic Access',
      'Settings page and navigation title for account-level third-party model consent',
      translationKey('Heading.AgenticAccess', TranslationNamespace.Navigation),
    ),
    description: tPendingTranslation(
      'Manage third-party models in agentic workflows.',
      'Description of the Agentic Access settings category',
      translationKey('Description.AgenticAccess', TranslationNamespace.Settings),
    ),
  };
}

export default function useAgenticAccessCopy() {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return {
    ...getAgenticAccessNavigationCopy(tPendingTranslation),
    models: tPendingTranslation(
      'Third-party models',
      'Heading above the account-level third-party generation model setting',
      translationKey('Heading.AgenticThirdPartyModels', TranslationNamespace.Settings),
    ),
    toggle: tPendingTranslation(
      'Allow third-party models in agentic workflows',
      'Toggle that accepts terms and enables third-party models for the signed-in account',
      translationKey('Label.AgenticThirdPartyModels', TranslationNamespace.Settings),
    ),
    agreed: tPendingTranslation(
      'Agreed',
      'Status shown only when account-level third-party model consent is saved as enabled',
      translationKey('Label.AgenticAgreed', TranslationNamespace.Settings),
    ),
    viewAgreement: tPendingTranslation(
      'View agreement',
      'Link to the agreement for third-party models in agentic workflows',
      translationKey('Action.AgenticViewAgreement', TranslationNamespace.Settings),
    ),
    saveFailed: tPendingTranslation(
      'Unable to save your setting. Please try again.',
      'Error after saving account-level third-party model consent fails',
      translationKey('Error.AgenticAccessSaveFailed', TranslationNamespace.Settings),
    ),
    loadFailed: tPendingTranslation(
      'Unable to load your setting. Please try again.',
      'Error after refreshing account-level third-party model consent fails',
      translationKey('Error.AgenticAccessLoadFailed', TranslationNamespace.Settings),
    ),
  };
}
