import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import type { TranslationDescriptor } from '../types/formSchema';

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
        case 'Action.CancelParentRequest':
          return tPendingTranslation(
            'Cancel',
            'Button that closes the parent setup form.',
            translationKey('Action.CancelParentRequest', TranslationNamespace.Wallet),
          );
        case 'Action.ContinueOnboarding':
          return tPendingTranslation(
            'Continue',
            'Button that advances wallet onboarding.',
            translationKey('Action.ContinueOnboarding', TranslationNamespace.Wallet),
          );
        case 'Action.ExitKyc':
          return tPendingTranslation(
            'Exit',
            'Button that exits identity verification.',
            translationKey('Action.ExitKyc', TranslationNamespace.Wallet),
          );
        case 'Action.ExitOnboarding':
          return tPendingTranslation(
            'Exit',
            'Button that exits wallet onboarding.',
            translationKey('Action.ExitOnboarding', TranslationNamespace.Wallet),
          );
        case 'Action.PreviousOnboarding':
          return tPendingTranslation(
            'Previous',
            'Button that returns to the previous onboarding step.',
            translationKey('Action.PreviousOnboarding', TranslationNamespace.Wallet),
          );
        case 'Action.ResumeWalletSetup':
          return tPendingTranslation(
            'Resume setup',
            'Button that resumes Roblox Wallet onboarding.',
            translationKey('Action.ResumeWalletSetup', TranslationNamespace.Wallet),
          );
        case 'Action.RetryKyc':
          return tPendingTranslation(
            'Try again',
            'Button that retries loading identity verification.',
            translationKey('Action.RetryKyc', TranslationNamespace.Wallet),
          );
        case 'Action.BackToCreatorHub':
          return tPendingTranslation(
            'Back to Creator Hub',
            'Button that leaves a rejected wallet application.',
            translationKey('Action.BackToCreatorHub', TranslationNamespace.Wallet),
          );
        case 'Action.SendParentRequest':
          return tPendingTranslation(
            'Send request',
            'Button that sends a parent setup request.',
            translationKey('Action.SendParentRequest', TranslationNamespace.Wallet),
          );
        case 'Action.StartWalletOnboarding':
          return tPendingTranslation(
            'Set up wallet',
            'Button that starts Roblox Wallet onboarding.',
            translationKey('Action.StartWalletOnboarding', TranslationNamespace.Wallet),
          );
        case 'Action.SubmitOnboarding':
          return tPendingTranslation(
            'Submit',
            'Button that submits wallet onboarding.',
            translationKey('Action.SubmitOnboarding', TranslationNamespace.Wallet),
          );
        case 'Action.UnderReview':
          return tPendingTranslation(
            'Under review',
            'Disabled wallet setup button shown while an application is under review.',
            translationKey('Action.UnderReview', TranslationNamespace.Wallet),
          );
        case 'Action.VerifyEmail':
          return tPendingTranslation(
            'Verify',
            'Button that checks email verification status.',
            translationKey('Action.VerifyEmail', TranslationNamespace.Wallet),
          );
        case 'Description.ApplicationReview':
          return tPendingTranslation(
            'We will let you know when the review is complete.',
            'Description shown while a wallet application is under review.',
            translationKey('Description.ApplicationReview', TranslationNamespace.Wallet),
          );
        case 'Description.DailyEarnings':
          return tPendingTranslation(
            'Eligible sales are added to your wallet every day.',
            'Description for the daily earnings wallet feature.',
            translationKey('Description.DailyEarnings', TranslationNamespace.Wallet),
          );
        case 'Description.EmailUse':
          return tPendingTranslation(
            'Your email is used for communication about Roblox Wallet.',
            'Explains why a verified email is required.',
            translationKey('Description.EmailUse', TranslationNamespace.Wallet),
          );
        case 'Description.KycUnavailable':
          return tPendingTranslation(
            'Please try again or return to wallet setup.',
            'Guidance shown when the identity verification form fails to load.',
            translationKey('Description.KycUnavailable', TranslationNamespace.Wallet),
          );
        case 'Description.KycEmbeddingError':
          return tPendingTranslation(
            "We couldn't load identity verification. Please try again later.",
            'Guidance shown when embedded identity verification fails to load.',
            translationKey('Description.KycEmbeddingError', TranslationNamespace.Wallet),
          );
        case 'Description.MinimumAge':
          return tPendingTranslation(
            'You must be at least 18 years old to set up a wallet.',
            'Explains the minimum age for wallet onboarding.',
            translationKey('Description.MinimumAge', TranslationNamespace.Wallet),
          );
        case 'Description.NoRfiNeeded':
          return tPendingTranslation(
            'You have no outstanding actions required.',
            'Message shown when there is no open wallet information request.',
            translationKey('Description.NoRfiNeeded', TranslationNamespace.Wallet),
          );
        case 'Description.ParentRequired':
          return tPendingTranslation(
            'Enter a parent or guardian email to request help with setup.',
            'Description for the parent email form.',
            translationKey('Description.ParentRequired', TranslationNamespace.Wallet),
          );
        case 'Description.PrepareWalletInformation':
          return tPendingTranslation(
            'Before getting started, we recommend you have the following information in hand.',
            'Introduction to the wallet onboarding preparation checklist.',
            translationKey('Description.PrepareWalletInformation', TranslationNamespace.Wallet),
          );
        case 'Description.RfiSubmitted':
          return tPendingTranslation(
            'Your application is under review.',
            'Description shown after additional wallet information is submitted.',
            translationKey('Description.RfiSubmitted', TranslationNamespace.Wallet),
          );
        case 'Description.RfiEmbeddingError':
          return tPendingTranslation(
            "We couldn't load additional verification. Please try again later.",
            'Guidance shown when embedded additional verification fails to load.',
            translationKey('Description.RfiEmbeddingError', TranslationNamespace.Wallet),
          );
        case 'Description.SimpleTransfers':
          return tPendingTranslation(
            'Move available money to a linked bank account.',
            'Description for the wallet transfer feature.',
            translationKey('Description.SimpleTransfers', TranslationNamespace.Wallet),
          );
        case 'Description.WalletLanding':
          return tPendingTranslation(
            'Turn eligible earnings into cash and transfer money to your bank.',
            'Description on the Roblox Wallet onboarding landing page.',
            translationKey('Description.WalletLanding', TranslationNamespace.Wallet),
          );
        case 'Description.ApplicationRejected':
          return tPendingTranslation(
            'This application cannot continue. Return to Creator Hub.',
            'Guidance shown when a wallet application was rejected.',
            translationKey('Description.ApplicationRejected', TranslationNamespace.Wallet),
          );
        case 'Description.WalletReady':
          return tPendingTranslation(
            'You can now manage your wallet from Creator Hub.',
            'Description shown when a Roblox Wallet has been created.',
            translationKey('Description.WalletReady', TranslationNamespace.Wallet),
          );
        case 'Description.WalletUnavailable':
          return tPendingTranslation(
            'This account is not currently eligible for Roblox Wallet.',
            'Description shown when the creator cannot set up a wallet.',
            translationKey('Description.WalletUnavailable', TranslationNamespace.Wallet),
          );
        case 'Description.WalletEligibility':
          return tPendingTranslation(
            'Roblox Wallet is available to eligible adult creators in supported regions.',
            'Summary of wallet onboarding eligibility.',
            translationKey('Description.WalletEligibility', TranslationNamespace.Wallet),
          );
        case 'Error.CreatorUnderage':
          return tPendingTranslation(
            'You must be at least 18 years old.',
            'Error shown when a creator is too young for wallet onboarding.',
            translationKey('Error.CreatorUnderage', TranslationNamespace.Wallet),
          );
        case 'Error.InvalidBirthDate':
          return tPendingTranslation(
            'Enter a valid date (MM/DD/YYYY).',
            'Error shown when a birth date has an invalid format or value.',
            translationKey('Error.InvalidBirthDate', TranslationNamespace.Wallet),
          );
        case 'Error.InvalidCreatorAge':
          return tPendingTranslation(
            'Enter a valid age.',
            'Error shown when a birth date implies an invalid age.',
            translationKey('Error.InvalidCreatorAge', TranslationNamespace.Wallet),
          );
        case 'Error.InvalidParentEmail':
          return tPendingTranslation(
            'Enter a valid email address.',
            'Validation error for the parent or guardian email field.',
            translationKey('Error.InvalidParentEmail', TranslationNamespace.Wallet),
          );
        case 'Error.RequiredField':
          return tPendingTranslation(
            'This field is required.',
            'Error shown when a required onboarding field is empty.',
            translationKey('Error.RequiredField', TranslationNamespace.Wallet),
          );
        case 'Heading.AgeVerification':
          return tPendingTranslation(
            'Age verification',
            'Heading for wallet age verification.',
            translationKey('Heading.AgeVerification', TranslationNamespace.Wallet),
          );
        case 'Heading.ApplicationReview':
          return tPendingTranslation(
            'Your application is under review',
            'Heading shown while a wallet application is under review.',
            translationKey('Heading.ApplicationReview', TranslationNamespace.Wallet),
          );
        case 'Heading.DailyEarnings':
          return tPendingTranslation(
            'Daily earnings',
            'Title for the daily earnings wallet feature.',
            translationKey('Heading.DailyEarnings', TranslationNamespace.Wallet),
          );
        case 'Heading.InformationNeeded':
          return tPendingTranslation(
            'Information needed',
            'Heading above the wallet onboarding requirements.',
            translationKey('Heading.InformationNeeded', TranslationNamespace.Wallet),
          );
        case 'Heading.KycUnavailable':
          return tPendingTranslation(
            'Identity verification could not load',
            'Heading shown when the identity verification form fails to load.',
            translationKey('Heading.KycUnavailable', TranslationNamespace.Wallet),
          );
        case 'Heading.EmbeddingError':
          return tPendingTranslation(
            'Something went wrong',
            'Heading shown when an embedded wallet verification form fails to load.',
            translationKey('Heading.EmbeddingError', TranslationNamespace.Wallet),
          );
        case 'Heading.NoRfiNeeded':
          return tPendingTranslation(
            'No additional information is needed',
            'Heading shown when there is no open wallet information request.',
            translationKey('Heading.NoRfiNeeded', TranslationNamespace.Wallet),
          );
        case 'Heading.ParentRequired':
          return tPendingTranslation(
            'Parent or guardian required',
            'Heading for the parent email form.',
            translationKey('Heading.ParentRequired', TranslationNamespace.Wallet),
          );
        case 'Heading.PersonalInformationNeeded':
          return tPendingTranslation(
            'Personal information',
            'Heading for the personal information needed during wallet onboarding.',
            translationKey('Heading.PersonalInformationNeeded', TranslationNamespace.Wallet),
          );
        case 'Heading.RfiSubmitted':
          return tPendingTranslation(
            'Additional information submitted',
            'Heading shown after additional wallet information is submitted.',
            translationKey('Heading.RfiSubmitted', TranslationNamespace.Wallet),
          );
        case 'Heading.RobloxVerification':
          return tPendingTranslation(
            'Roblox verification',
            'Heading for wallet email verification.',
            translationKey('Heading.RobloxVerification', TranslationNamespace.Wallet),
          );
        case 'Heading.SimpleTransfers':
          return tPendingTranslation(
            'Simple transfers',
            'Title for the wallet transfer feature.',
            translationKey('Heading.SimpleTransfers', TranslationNamespace.Wallet),
          );
        case 'Heading.WalletLanding':
          return tPendingTranslation(
            'Get paid with Roblox Wallet',
            'Heading on the Roblox Wallet onboarding landing page.',
            translationKey('Heading.WalletLanding', TranslationNamespace.Wallet),
          );
        case 'Heading.ApplicationRejected':
          return tPendingTranslation(
            'Your wallet application was not approved',
            'Heading shown when a wallet application was rejected.',
            translationKey('Heading.ApplicationRejected', TranslationNamespace.Wallet),
          );
        case 'Heading.WalletReady':
          return tPendingTranslation(
            'Your Roblox Wallet is ready',
            'Heading shown when a Roblox Wallet has been created.',
            translationKey('Heading.WalletReady', TranslationNamespace.Wallet),
          );
        case 'Heading.WalletUnavailable':
          return tPendingTranslation(
            'Wallet setup is unavailable',
            'Heading shown when the creator cannot set up a wallet.',
            translationKey('Heading.WalletUnavailable', TranslationNamespace.Wallet),
          );
        case 'Label.AgeVerificationStep':
          return tPendingTranslation(
            'Age verification',
            'Label for the wallet age verification step.',
            translationKey('Label.AgeVerificationStep', TranslationNamespace.Wallet),
          );
        case 'Label.BirthDate':
          return tPendingTranslation(
            'When is your birth date?',
            'Label for the creator birth date field.',
            translationKey('Label.BirthDate', TranslationNamespace.Wallet),
          );
        case 'Label.ContactInformationNeeded':
          return tPendingTranslation(
            'Contact information: residential address, email, and phone number',
            'Required contact information listed before wallet onboarding.',
            translationKey('Label.ContactInformationNeeded', TranslationNamespace.Wallet),
          );
        case 'Label.DatePicker':
          return tPendingTranslation(
            'Date picker',
            'Accessible label for the wallet onboarding date picker.',
            translationKey('Label.DatePicker', TranslationNamespace.Wallet),
          );
        case 'Label.EmailVerification':
          return tPendingTranslation(
            'Email verification',
            'Title of the email verification item.',
            translationKey('Label.EmailVerification', TranslationNamespace.Wallet),
          );
        case 'Label.EmailVerificationChecking':
          return tPendingTranslation(
            'Checking email verification',
            'Accessible label while email verification status loads.',
            translationKey('Label.EmailVerificationChecking', TranslationNamespace.Wallet),
          );
        case 'Label.EmailVerificationStep':
          return tPendingTranslation(
            'Email verification',
            'Label for the wallet email verification step.',
            translationKey('Label.EmailVerificationStep', TranslationNamespace.Wallet),
          );
        case 'Label.GovernmentId':
          return tPendingTranslation(
            'Government ID',
            'Required document listed before wallet onboarding.',
            translationKey('Label.GovernmentId', TranslationNamespace.Wallet),
          );
        case 'Label.KycLoading':
          return tPendingTranslation(
            'Loading identity verification',
            'Accessible label while the identity verification form loads.',
            translationKey('Label.KycLoading', TranslationNamespace.Wallet),
          );
        case 'Label.NextMonth':
          return tPendingTranslation(
            'Next month',
            'Accessible label that advances the date picker one month.',
            translationKey('Label.NextMonth', TranslationNamespace.Wallet),
          );
        case 'Label.OnboardingGetStarted':
          return tPendingTranslation(
            'Get started',
            'Label for the first wallet onboarding step.',
            translationKey('Label.OnboardingGetStarted', TranslationNamespace.Wallet),
          );
        case 'Label.OnboardingLoading':
          return tPendingTranslation(
            'Loading wallet onboarding',
            'Accessible label while wallet onboarding translations load.',
            translationKey('Label.OnboardingLoading', TranslationNamespace.Wallet),
          );
        case 'Label.ParentEmail':
          return tPendingTranslation(
            'Parent or guardian email',
            'Label for the parent or guardian email field.',
            translationKey('Label.ParentEmail', TranslationNamespace.Wallet),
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
        case 'Label.TaxIdentifier':
          return tPendingTranslation(
            'SSN or ITIN',
            'Required tax identifier listed before wallet onboarding.',
            translationKey('Label.TaxIdentifier', TranslationNamespace.Wallet),
          );
        case 'Label.WalletOnboardingLoading':
          return tPendingTranslation(
            'Loading wallet setup',
            'Accessible label while wallet onboarding loads.',
            translationKey('Label.WalletOnboardingLoading', TranslationNamespace.Wallet),
          );
        case 'Label.OpenDatePicker':
          return tPendingTranslation(
            'Open date picker',
            'Accessible label for the button that opens the birth date picker.',
            translationKey('Label.OpenDatePicker', TranslationNamespace.Wallet),
          );
        case 'Label.PreviousMonth':
          return tPendingTranslation(
            'Previous month',
            'Accessible label that returns the date picker one month.',
            translationKey('Label.PreviousMonth', TranslationNamespace.Wallet),
          );
        case 'Message.EmailVerified':
          return tPendingTranslation(
            'Verified',
            'Status shown after email verification succeeds.',
            translationKey('Message.EmailVerified', TranslationNamespace.Wallet),
          );
        case 'Message.ParentRequestSent':
          return tPendingTranslation(
            'Parent request sent',
            'Confirmation shown after a parent setup request is sent.',
            translationKey('Message.ParentRequestSent', TranslationNamespace.Wallet),
          );
        case 'Placeholder.BirthDate':
          return tPendingTranslation(
            'MM/DD/YYYY',
            'Placeholder showing the required birth date format.',
            translationKey('Placeholder.BirthDate', TranslationNamespace.Wallet),
          );
        default:
          throw new Error('Unsupported Wallet translation descriptor');
      }
    },
    [tPendingTranslation],
  );
  return { ready, translateDescriptor };
};
