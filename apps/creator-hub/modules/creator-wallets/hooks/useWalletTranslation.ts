import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import type { TranslationDescriptor } from '../types/walletTranslation';

export const useWalletTranslation = () => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const translateDescriptor = useCallback(
    (descriptor: TranslationDescriptor) => {
      switch (descriptor.key) {
        case 'Action.AddWalletInformation':
          return tPendingTranslation(
            'Add information',
            'Button that opens a request for additional information.',
            translationKey('Action.AddWalletInformation', TranslationNamespace.Wallet),
          );
        case 'Action.BackToWalletSetup':
          return tPendingTranslation(
            'Back to wallet setup',
            'Button that returns to wallet setup.',
            translationKey('Action.BackToWalletSetup', TranslationNamespace.Wallet),
          );
        case 'Action.CancelWalletSetup':
          return tPendingTranslation(
            'Cancel',
            'Button that leaves Roblox Wallet setup and returns to the wallet landing page.',
            translationKey('Action.CancelWalletSetup', TranslationNamespace.Wallet),
          );
        case 'Action.ContinueWalletDraft':
          return tPendingTranslation(
            'Continue',
            'Button that resumes an unfinished Roblox Wallet application.',
            translationKey('Action.ContinueWalletDraft', TranslationNamespace.Wallet),
          );
        case 'Action.GetStartedWalletSetup':
          return tPendingTranslation(
            'Get started',
            'Button that starts or resumes Roblox Wallet setup.',
            translationKey('Action.GetStartedWalletSetup', TranslationNamespace.Wallet),
          );
        case 'Action.GoToWallet':
          return tPendingTranslation(
            'Go to wallet',
            'Button on the Roblox Wallet landing page that opens the finance overview for creators who already have a wallet.',
            translationKey('Action.GoToWallet', TranslationNamespace.Wallet),
          );
        case 'Action.RetryWalletOnboardingStatus':
          return tPendingTranslation(
            'Try again',
            'Button on the Roblox Wallet landing page that reloads the wallet setup status after it could not be determined.',
            translationKey('Action.RetryWalletOnboardingStatus', TranslationNamespace.Wallet),
          );
        case 'Action.UnderReview':
          return tPendingTranslation(
            'Under review',
            'Disabled wallet setup button shown while an application is under review.',
            translationKey('Action.UnderReview', TranslationNamespace.Wallet),
          );
        case 'Action.WalletSetupComingSoon':
          return tPendingTranslation(
            'Coming soon',
            'Disabled wallet setup button shown when the creator is not eligible for Roblox Wallet yet.',
            translationKey('Action.WalletSetupComingSoon', TranslationNamespace.Wallet),
          );
        case 'Description.KycEmbeddingError':
          return tPendingTranslation(
            "We couldn't load identity verification. Please try again later.",
            'Guidance shown when embedded identity verification fails to load.',
            translationKey('Description.KycEmbeddingError', TranslationNamespace.Wallet),
          );
        case 'Description.NoRfiNeeded':
          return tPendingTranslation(
            'You have no outstanding actions required.',
            'Message shown when there is no open wallet information request.',
            translationKey('Description.NoRfiNeeded', TranslationNamespace.Wallet),
          );
        case 'Description.RfiEmbeddingError':
          return tPendingTranslation(
            "We couldn't load additional verification. Please try again later.",
            'Guidance shown when embedded additional verification fails to load.',
            translationKey('Description.RfiEmbeddingError', TranslationNamespace.Wallet),
          );
        case 'Heading.EmbeddingError':
          return tPendingTranslation(
            'Something went wrong',
            'Heading shown when an embedded wallet verification form fails to load.',
            translationKey('Heading.EmbeddingError', TranslationNamespace.Wallet),
          );
        case 'Label.KycApplicationFormLoading':
          return tPendingTranslation(
            'Loading application form',
            'Text below the spinner while the identity verification form loads.',
            translationKey('Label.KycApplicationFormLoading', TranslationNamespace.Wallet),
          );
        case 'Label.KycLoading':
          return tPendingTranslation(
            'Loading identity verification',
            'Accessible label while the identity verification form loads.',
            translationKey('Label.KycLoading', TranslationNamespace.Wallet),
          );
        case 'Label.RfiLoading':
          return tPendingTranslation(
            'Loading additional verification',
            'Accessible label while additional wallet verification loads.',
            translationKey('Label.RfiLoading', TranslationNamespace.Wallet),
          );
        case 'Label.RfiFormLoading':
          return tPendingTranslation(
            'Loading additional verification',
            'Accessible label while the additional verification form loads.',
            translationKey('Label.RfiFormLoading', TranslationNamespace.Wallet),
          );
        case 'Label.WalletOnboardingLoading':
          return tPendingTranslation(
            'Loading wallet setup',
            'Accessible label while wallet onboarding loads.',
            translationKey('Label.WalletOnboardingLoading', TranslationNamespace.Wallet),
          );
        default:
          throw new Error('Unsupported Wallet translation descriptor');
      }
    },
    [tPendingTranslation],
  );
  return { ready, translateDescriptor };
};
