import React from 'react';
import { GenericCreatorSettingType } from '@rbx/client-creator-settings/v1';

export type TOnboardingStep = {
  id: string;
  titleKey: string;
  descriptionKey: string;
  IconComponent: React.FunctionComponent<
    React.PropsWithChildren<{
      classes?: { root?: string };
    }>
  >;
  link: string;
  completed?: boolean;
};

export const HOMEPAGE_ONBOARDING_BANNER_SETTING_TYPE =
  GenericCreatorSettingType.HomeStudioDocumentationUpsell;
export const HOMEPAGE_ONBOARDING_DISMISS_SETTING_VALUE = 'dimiss';
export const HOMEPAGE_ONBOARDING_RESET_SETTING_VALUE = 'reset';
