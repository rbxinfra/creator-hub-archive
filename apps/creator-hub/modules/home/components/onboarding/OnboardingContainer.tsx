import type { FunctionComponent } from 'react';
import React, { useState } from 'react';
import { withTranslation } from '@rbx/intl';
import { makeStyles } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useGetGenericCreatorSetting,
  useCreateOrUpdateGenericCreatorSettings,
} from '@modules/react-query/creatorSettings';
import {
  HOMEPAGE_ONBOARDING_DISMISS_SETTING_VALUE,
  HOMEPAGE_ONBOARDING_BANNER_SETTING_TYPE,
} from '../../constants/onboardingStepsConstants';
import Section from '../common/Section';
import VideoOnboarding from './VideoOnboarding';

const useStyles = makeStyles()({
  section: {
    opacity: 1,
    transition: '400ms',
  },
  dismissedSection: {
    opacity: 0,
    height: 0,
    marginBottom: 0,
  },
});

const OnboardingContainer: FunctionComponent = () => {
  const { user } = useAuthentication();
  const {
    classes: { section, dismissedSection },
    cx,
  } = useStyles();
  const [dismissed, setDismiss] = useState(false);
  const { data: onboardingSetting, isFetched: isFetchedOnboardingSetting } =
    useGetGenericCreatorSetting(user?.id, HOMEPAGE_ONBOARDING_BANNER_SETTING_TYPE);

  const shouldReturnNull =
    !isFetchedOnboardingSetting || onboardingSetting === HOMEPAGE_ONBOARDING_DISMISS_SETTING_VALUE;

  const { mutateAsync: updateSettings } = useCreateOrUpdateGenericCreatorSettings();

  const onDismiss = async () => {
    setDismiss(true);
    await updateSettings({
      userId: user?.id,
      setting: HOMEPAGE_ONBOARDING_BANNER_SETTING_TYPE,
      settingValue: HOMEPAGE_ONBOARDING_DISMISS_SETTING_VALUE,
    });
    unifiedLoggerClient.logClickEvent({
      eventName: 'dismissOnboardingBanner',
    });
  };

  if (shouldReturnNull) {
    return null;
  }

  return (
    <Section classes={{ root: cx(section, { [dismissedSection]: dismissed }) }}>
      <VideoOnboarding onDismiss={onDismiss} />
    </Section>
  );
};

export default withTranslation(OnboardingContainer, [
  TranslationNamespace.Creations,
  TranslationNamespace.Home,
]);
