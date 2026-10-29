import { useMemo } from 'react';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { getSupportFormUrl } from '@modules/miscellaneous/urls/www';
import { RobloxWalletRfiRoute } from '../../consts/robloxWalletRoutes';
import AirwallexDisclosure from '../AirwallexDisclosure';
import WalletStatusScreen from '../WalletStatusScreen';

export type OnboardingOutcome = 'submitted' | 'requestedForInformation' | 'walletOpen' | 'rejected';

const FinanceOverviewHref = '/dashboard/finance/overview';

interface OutcomeContent {
  icon: TTailwindIconClass;
  title: string;
  body: string;
  actionLabel: string;
  actionHref: string;
  actionVariant: 'Emphasis' | 'Standard';
  isActionExternal?: boolean;
  actionWidth?: 'Default' | 'Wide';
  hasDisclosure?: boolean;
}

interface OnboardingOutcomeStepProps {
  outcome: OnboardingOutcome;
}

const OnboardingOutcomeStep = ({ outcome }: OnboardingOutcomeStepProps) => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const content = useMemo<Record<OnboardingOutcome, OutcomeContent>>(
    () => ({
      submitted: {
        icon: 'icon-regular-person-clock',
        title: tPendingTranslation(
          'Application submitted',
          'Heading shown after a creator submits Roblox Wallet identity verification.',
          translationKey('Heading.WalletApplicationSubmitted', TranslationNamespace.Wallet),
        ),
        body: tPendingTranslation(
          "Your application is in review. We'll email you with updates, including if we need anything else from you.",
          'Explains what happens after a Roblox Wallet application is submitted.',
          translationKey('Description.WalletApplicationSubmitted', TranslationNamespace.Wallet),
        ),
        actionLabel: tPendingTranslation(
          'OK',
          'Button that leaves the Roblox Wallet application submitted screen.',
          translationKey('Action.WalletApplicationSubmittedOk', TranslationNamespace.Wallet),
        ),
        actionHref: FinanceOverviewHref,
        actionVariant: 'Standard',
      },
      requestedForInformation: {
        icon: 'icon-regular-rectangle-list',
        title: tPendingTranslation(
          'Provide additional information',
          'Heading shown when Roblox Wallet review needs more information from the creator.',
          translationKey('Heading.WalletProvideMoreInformation', TranslationNamespace.Wallet),
        ),
        body: tPendingTranslation(
          'We need a bit more information to complete your application.',
          'Explains that Roblox Wallet review needs more information.',
          translationKey('Description.WalletProvideMoreInformation', TranslationNamespace.Wallet),
        ),
        actionLabel: tPendingTranslation(
          'Continue',
          'Button that opens the Roblox Wallet additional information form.',
          translationKey('Action.WalletProvideMoreInformation', TranslationNamespace.Wallet),
        ),
        actionHref: RobloxWalletRfiRoute,
        actionVariant: 'Standard',
        hasDisclosure: true,
      },
      walletOpen: {
        icon: 'icon-regular-circle-check',
        title: tPendingTranslation(
          'Your Roblox Wallet is now open!',
          'Heading shown when a creator’s Roblox Wallet has been created.',
          translationKey('Heading.WalletNowOpen', TranslationNamespace.Wallet),
        ),
        body: tPendingTranslation(
          "You're almost ready to earn in USD and view analytics in your wallet. Complete a few final setup steps to get started.",
          'Explains the remaining setup after a Roblox Wallet is created.',
          translationKey('Description.WalletNowOpen', TranslationNamespace.Wallet),
        ),
        actionLabel: tPendingTranslation(
          'Continue',
          'Button that opens the Roblox Wallet finance overview.',
          translationKey('Action.WalletNowOpenContinue', TranslationNamespace.Wallet),
        ),
        actionHref: FinanceOverviewHref,
        actionVariant: 'Emphasis',
        actionWidth: 'Wide',
        hasDisclosure: true,
      },
      rejected: {
        icon: 'icon-regular-circle-x',
        title: tPendingTranslation(
          "We couldn't open your Roblox Wallet",
          'Heading shown when a creator’s Roblox Wallet application was rejected.',
          translationKey('Heading.WalletCouldNotOpen', TranslationNamespace.Wallet),
        ),
        body: tPendingTranslation(
          "We weren’t able to verify your information. Please contact our support team and we'll help you sort it out.",
          'Banner on the Roblox Wallet landing page when the creator’s wallet application was rejected.',
          translationKey('Description.WalletApplicationRejected', TranslationNamespace.Wallet),
        ),
        actionLabel: tPendingTranslation(
          'Contact support',
          'Link in the rejected Roblox Wallet application banner that opens Roblox support.',
          translationKey('Action.ContactWalletSupport', TranslationNamespace.Wallet),
        ),
        actionHref: getSupportFormUrl(),
        actionVariant: 'Standard',
        isActionExternal: true,
        actionWidth: 'Wide',
        hasDisclosure: true,
      },
    }),
    [tPendingTranslation],
  );
  const current = content[outcome];

  if (!ready) {
    return (
      <div className='flex justify-center padding-xlarge'>
        <ProgressCircle ariaLabel={current.title} size='Large' variant='Indeterminate' />
      </div>
    );
  }
  const { hasDisclosure, ...screen } = current;
  return (
    <WalletStatusScreen
      {...screen}
      footer={
        hasDisclosure ? (
          <div className='width-full margin-top-auto'>
            <AirwallexDisclosure />
          </div>
        ) : undefined
      }
    />
  );
};

export default OnboardingOutcomeStep;
