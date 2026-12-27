import { useMutation, useQuery } from '@tanstack/react-query';
import type { GenericCreatorSettingType } from '@rbx/client-creator-settings/v1';
import type { NotificationChannel } from '@modules/clients/creatorSettings';
import { genericCreatorSettingsClient } from '@modules/clients/creatorSettings';
import getCreatorSettings from './creatorSettingsRequests';

export const getCreatorSettingsQueryKey = (userId: number | null | undefined) =>
  ['creatorSettings', userId] as const;

export function useGetCreatorSettings(
  userId?: number | null,
  notificationChannels?: NotificationChannel[],
) {
  return useQuery({
    queryKey: getCreatorSettingsQueryKey(userId),
    queryFn: async () => {
      if (userId == null) {
        throw new Error('Invalid user id');
      }

      const response = await getCreatorSettings(userId.toString(), notificationChannels);
      return response.categories ?? [];
    },
    enabled: Boolean(userId),
  });
}

export function useGetGenericCreatorSettings(userId: number | undefined) {
  return useQuery({
    queryKey: getCreatorSettingsQueryKey(userId),
    queryFn: async () => {
      if (userId === undefined) {
        throw new TypeError('Invalid user id');
      }

      const res = await genericCreatorSettingsClient.getGenericCreatorSettingsByUserId(userId);
      const settings: Partial<Record<GenericCreatorSettingType, string>> = {};
      if (!res.settings) {
        return settings;
      }

      return res.settings.reduce((acc, { settingType, settingValue }) => {
        if (settingType) {
          acc[settingType] = settingValue ?? '';
        }
        return acc;
      }, settings);
    },
    enabled: Boolean(userId),
  });
}

export const getGenericCreatorSettingQueryKey = (
  userId: number | undefined,
  setting: GenericCreatorSettingType,
) => ['creatorSettings', userId, setting] as const;

export function useGetGenericCreatorSetting(
  userId: number | undefined,
  setting: GenericCreatorSettingType,
) {
  return useQuery({
    queryKey: getGenericCreatorSettingQueryKey(userId, setting),
    queryFn: async () => {
      if (userId === undefined) {
        throw new TypeError('Invalid user id');
      }
      const res = await genericCreatorSettingsClient.getGenericCreatorSetting(userId, setting);
      return res.settingValue ?? '';
    },
    enabled: Boolean(userId),
  });
}

type TCreateOrUpdateGenericCreatorSettingRequest = {
  userId: number | undefined;
  setting: GenericCreatorSettingType;
  settingValue: string;
};
export function useCreateOrUpdateGenericCreatorSettings() {
  return useMutation({
    mutationFn: async ({
      userId,
      setting,
      settingValue,
    }: TCreateOrUpdateGenericCreatorSettingRequest) => {
      if (userId === undefined) {
        throw new Error('Invalid user id');
      }

      return genericCreatorSettingsClient.updateGenericCreatorSetting(
        userId,
        setting,
        settingValue,
      );
    },
  });
}
