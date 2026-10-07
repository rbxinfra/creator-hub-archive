import { type ReactNode, useMemo } from 'react';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

export interface OnboardingStepLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  /** Omit on the first step, which has no Back button. */
  onBack?: () => void;
  onContinue: () => void;
  onCancel: () => void;
  isContinueDisabled?: boolean;
  isContinueLoading?: boolean;
  /** Shows a generic retry message, e.g. after the step's save request fails. */
  hasError?: boolean;
}

const OnboardingStepLayout = ({
  title,
  description,
  children,
  onBack,
  onContinue,
  onCancel,
  isContinueDisabled = false,
  isContinueLoading = false,
  hasError = false,
}: OnboardingStepLayoutProps) => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const copy = useMemo(
    () => ({
      loading: tPendingTranslation(
        'Loading wallet setup',
        'Accessible label while a Roblox Wallet setup step loads.',
        translationKey('Label.WalletSetupStepLoading', TranslationNamespace.Wallet),
      ),
      heading: tPendingTranslation(
        'Set up your Roblox Wallet',
        'Heading shown above every Roblox Wallet setup step.',
        translationKey('Heading.SetUpRobloxWallet', TranslationNamespace.Wallet),
      ),
      back: tPendingTranslation(
        'Back',
        'Button that returns to the previous Roblox Wallet setup step.',
        translationKey('Action.BackWalletSetupStep', TranslationNamespace.Wallet),
      ),
      continue: tPendingTranslation(
        'Continue',
        'Button that advances wallet onboarding.',
        translationKey('Action.ContinueOnboarding', TranslationNamespace.Wallet),
      ),
      cancel: tPendingTranslation(
        'Cancel',
        'Button that leaves Roblox Wallet setup and returns to the wallet landing page.',
        translationKey('Action.CancelWalletSetup', TranslationNamespace.Wallet),
      ),
      error: tPendingTranslation(
        'Something went wrong. Please try again.',
        'Error shown when a Roblox Wallet setup step could not be saved.',
        translationKey('Error.WalletSetupStepFailed', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  if (!ready) {
    return (
      <div className='flex justify-center padding-xlarge'>
        <ProgressCircle ariaLabel={copy.loading} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  return (
    <div className='flex flex-col items-center gap-xxlarge padding-xxlarge width-full'>
      <h1 className='text-heading-medium content-emphasis margin-none width-full max-width-[560px]'>
        {copy.heading}
      </h1>
      <div className='flex flex-col gap-[48px] width-full max-width-[560px]'>
        <div className='flex flex-col gap-xlarge'>
          <div className='flex flex-col'>
            <h2 className='text-heading-small content-emphasis margin-none padding-bottom-xsmall'>
              {title}
            </h2>
            <p className='text-body-medium content-default margin-none'>{description}</p>
          </div>
          {children}
          {hasError && (
            <p role='alert' className='text-body-small content-system-alert margin-none'>
              {copy.error}
            </p>
          )}
        </div>
        <div className='flex items-center justify-between gap-large'>
          <div>
            {onBack && (
              <Button type='button' variant='Standard' size='Medium' onClick={onBack}>
                {copy.back}
              </Button>
            )}
          </div>
          <div className='flex gap-medium'>
            <Button
              type='button'
              variant='Emphasis'
              size='Medium'
              isLoading={isContinueLoading}
              isDisabled={isContinueDisabled || isContinueLoading}
              onClick={onContinue}>
              {copy.continue}
            </Button>
            <Button type='button' variant='Standard' size='Medium' onClick={onCancel}>
              {copy.cancel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingStepLayout;
