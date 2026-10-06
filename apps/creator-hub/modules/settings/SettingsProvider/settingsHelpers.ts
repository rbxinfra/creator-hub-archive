import { settingsClient } from '@modules/clients/clientsettings';
import economyClient from '@modules/clients/economy';
import type { FeatureFlagName } from './featureFlags';
import { featureFlagDefaults } from './featureFlags';

type Widen<T> = T extends boolean
  ? boolean
  : T extends string
    ? string
    : T extends number
      ? number
      : T;

// Derived value type for flags based on corresponding default values
export type TClientSettings = {
  readonly [K in FeatureFlagName]: Widen<(typeof featureFlagDefaults)[K]>;
};

export const defaultClientSettings: TClientSettings = { ...featureFlagDefaults };

export type TIsUserEligibleForDevExSettings = {
  isUserEligibleForDevEx: boolean;
};

export type TExperienceEventsSettings = {
  isExperienceCreatedByCurrentUserOrGroup: boolean;
};

export type TSettings = TClientSettings &
  TIsUserEligibleForDevExSettings &
  TExperienceEventsSettings;

export const defaultIsUserEligibleForDevExSettings = {
  isUserEligibleForDevEx: false,
};

const defaultExperienceEventsSettings = {
  isExperienceCreatedByCurrentUserOrGroup: false,
};

export const defaultSettings: TSettings = {
  ...defaultClientSettings,
  ...defaultIsUserEligibleForDevExSettings,
  ...defaultExperienceEventsSettings,
};

const getLocalFlagOverrides = async (): Promise<Record<string, string>> => {
  try {
    const response = await fetch('/flag-overrides.json');
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- local dev overrides file maps flag names to string values
    return (await response.json()) as Record<string, string>;
  } catch {
    return {};
  }
};

export const getClientSettings = async (): Promise<TClientSettings> => {
  try {
    let { applicationSettings = {} } = await settingsClient.getApplicationSettings();

    if (process.env.NODE_ENV === 'development') {
      const overrides = await getLocalFlagOverrides();
      applicationSettings = { ...applicationSettings, ...overrides };
    }

    const parsedResponse: Record<string, boolean | string | number> = {};
    Object.entries(applicationSettings).forEach(([key, value]) => {
      try {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- keys without a default read undefined, and typeof handles that
        const settingType = typeof defaultClientSettings[key as keyof TClientSettings];
        // oxlint-disable-next-line typescript/no-unsafe-assignment -- boolean and number settings arrive as JSON strings
        parsedResponse[key] =
          settingType === 'boolean' || settingType === 'number' ? JSON.parse(value) : value;
      } catch (error) {
        console.error(error);
      }
    });
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- response values are parsed by default type but not schema-validated
    return parsedResponse as TClientSettings;
  } catch {
    return defaultClientSettings;
  }
};

export const getIsUserEligibleForDevExSettings =
  async (): Promise<TIsUserEligibleForDevExSettings> => {
    try {
      await economyClient.getDeveloperExchangeInfo();
      return { isUserEligibleForDevEx: true };
    } catch {
      return defaultIsUserEligibleForDevExSettings;
    }
  };
