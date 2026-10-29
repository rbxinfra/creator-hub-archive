import React, { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import GenericVerificationAlert from '../../verification/components/GenericVerificationAlert';

const TIMED_OPTIONS_SUNSET_DETAILS_URL =
  'https://devforum.roblox.com/t/testing-time-based-avatar-items-in-february/4275399/129';

const TIMED_OPTIONS_SUNSET_BANNER_DISMISSED_KEY = 'timedOptionsSunsetBannerDismissed';

const TimedOptionsSunsetBanner: React.FC = () => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [isDismissed, setIsDismissed] = useLocalStorage(
    TIMED_OPTIONS_SUNSET_BANNER_DISMISSED_KEY,
    false,
  );
  const handleDismiss = useCallback(() => {
    setIsDismissed(true);
  }, [setIsDismissed]);

  if (isDismissed) {
    return null;
  }

  return (
    <div className='margin-bottom-[16px]'>
      <GenericVerificationAlert
        alertTitle={tPendingTranslation(
          'Timed Options Update',
          'Title of the banner announcing that Timed Options purchases end on November 30.',
          translationKey('Heading.TimedOptionsUpdate', TranslationNamespace.Creations),
        )}
        alertDescription={tPendingTranslation(
          'Starting November 30th, Timed Options will no longer be available for purchase. Items will stay on sale as permanent purchases. Purchased Timed Options will continue until expiration.',
          'Body of the Timed Options sunset banner on the Avatar Items list and item details pages.',
          translationKey('Message.TimedOptionsSunset', TranslationNamespace.Creations),
        )}
        severity='warning'
        externalLink={TIMED_OPTIONS_SUNSET_DETAILS_URL}
        linkLabel={translate('Label.LearnMore')}
        allowCloseDialog
        onDismiss={handleDismiss}
      />
    </div>
  );
};

export default TimedOptionsSunsetBanner;
