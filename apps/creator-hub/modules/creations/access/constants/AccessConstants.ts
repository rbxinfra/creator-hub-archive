import { RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum } from '@rbx/client-develop/v1';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { AgeRestrictionType } from '../ExperienceAccessTypes';

export const MinimumRobuxPriceForPlaceSales = 25;
export const MaximumRobuxPriceForPlaceSales = 1000;
export const PrivateServerMinPrice = 10;
export const PrivateServerRegionalPricingMinPrice = 10;
export const PrivateServerMaxPrice = 500;
export const PrivateServerPriceChangeCooldownDays = 60;

// Advanced Settings layout sizes from Publishing 2.0 Figma.
export const FORM_MAX_WIDTH_PX = 989;
export const FORM_SECTION_GAP_PX = 32;
export const PAYMENT_ALERT_MAX_WIDTH_PX = 828;
export const REGION_CONTROL_MAX_WIDTH_PX = 313;
export const RADIO_CONTENT_INDENT_PX = 36;

// Unselected Advanced settings radios use Foundation Stroke Contrast in light mode.
export const unselectedRadioStrokeClassName =
  'data-[state=unchecked]:[border-color:var(--color-stroke-contrast-alpha)]';

// Hours a creator must wait before re-enabling Robux paid access after turning it off.
export const PaidAccessReactivationCooldownHours = 24;

export const FIAT_PAID_ACCESS_LEARN_MORE_URL = `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/monetization/paid-access-local-currency`;

export const ROBUX_PAID_ACCESS_LEARN_MORE_URL = `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/monetization/paid-access-robux`;

export const TELEPORT_LEARN_MORE_URL = `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/projects/teleport`;

export const devicesTypeTranslationKeys: {
  [key in RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum]: string;
} = {
  [RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum.Computer]:
    'Label.DeviceType.Desktop',
  [RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum.Phone]:
    'Label.DeviceType.Mobile',
  [RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum.Tablet]:
    'Label.DeviceType.Tablet',
  [RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum.Console]:
    'Label.DeviceType.Console',
  [RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum.Vr]: 'Label.DeviceType.VR',
  [RobloxApiDevelopModelsUniverseSettingsResponsePlayableDevicesEnum.Tv]: 'Label.DeviceType.TV',
};

export const ageRestrictionTypeTranslationKeys: { [key in AgeRestrictionType]: string } = {
  [AgeRestrictionType.AllAges]: 'Label.AllAges',
  [AgeRestrictionType.NinePlus]: 'Label.AgePlus',
  [AgeRestrictionType.ThirteenPlus]: 'Label.AgePlus',
  [AgeRestrictionType.EighteenPlus]: 'Label.AgePlus',
};
