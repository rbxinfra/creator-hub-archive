import { Button, Icon, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

interface OnboardingPendingScreenProps {
  email?: string;
  /** Replaces the application review heading. */
  title?: string;
  /** Replaces the application review details. */
  body?: string;
  onDone: () => void;
}

const OnboardingPendingScreen = ({
  email,
  title: titleOverride,
  body: bodyOverride,
  onDone,
}: OnboardingPendingScreenProps) => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const title =
    titleOverride ??
    tPendingTranslation(
      'Your application is under review',
      'Heading shown after a Roblox Wallet application is submitted.',
      translationKey('Heading.SubmittedApplicationReview', TranslationNamespace.Wallet),
    );
  const body =
    bodyOverride ??
    (email
      ? tPendingTranslation(
          'Thanks for applying! We’ll send an update to {email} as soon as your account is ready or if we need more information. This process usually takes a few minutes but may take longer.',
          'Review status details with the wallet contact email.',
          translationKey('Description.ApplicationReviewEmail', TranslationNamespace.Wallet),
          { email },
        )
      : tPendingTranslation(
          'Thanks for applying! We’ll send an update as soon as your account is ready or if we need more information. This process usually takes a few minutes but may take longer.',
          'Review status details when no wallet contact email is available.',
          translationKey('Description.ApplicationReviewNoEmail', TranslationNamespace.Wallet),
        ));
  const okLabel = tPendingTranslation(
    'OK',
    'Button that leaves the Roblox Wallet application submitted screen.',
    translationKey('Action.WalletApplicationSubmittedOk', TranslationNamespace.Wallet),
  );

  if (!ready) {
    return (
      <div className='flex justify-center padding-xlarge'>
        <ProgressCircle ariaLabel={title} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  return (
    <div className='flex width-full justify-center'>
      <div className='flex width-full max-width-[536px] flex-col items-center padding-top-[160px]'>
        <div className='margin-bottom-large flex width-full flex-col items-center'>
          <Icon
            name='icon-regular-person-clock'
            className='content-emphasis margin-bottom-large size-[48px]'
          />
          <div className='flex width-full flex-col items-center'>
            <span className='text-heading-medium content-emphasis margin-bottom-small text-align-x-center'>
              {title}
            </span>
            <span className='text-body-large content-emphasis text-align-x-center'>{body}</span>
          </div>
        </div>
        <Button variant='Standard' size='Large' className='width-[168px]' onClick={onDone}>
          {okLabel}
        </Button>
      </div>
    </div>
  );
};

export default OnboardingPendingScreen;
