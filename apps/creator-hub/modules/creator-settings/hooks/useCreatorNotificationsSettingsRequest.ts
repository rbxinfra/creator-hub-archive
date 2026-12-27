import { queryOptions } from '@tanstack/react-query';
import { definePageQuery, readyInput, skipInput } from '@rbx/barista-pages';
import type { CreatorNotificationCategory } from '@rbx/client-creator-settings/v1';
import { creatorSettingsClient } from '@modules/clients/creatorSettings';
import { sortNotificationsSettings } from '../notifications-settings/utils/sortNotificationsSettings';

export const emptyNotificationSettings: CreatorNotificationCategory[] = [];

export const notificationSettingsQueryKey = (userId: number) =>
  ['creator-settings', 'notifications', userId] as const;

export const notificationSettingsQueryOptions = (userId: number) =>
  queryOptions({
    queryKey: notificationSettingsQueryKey(userId),
    queryFn: async () => {
      const settings = await creatorSettingsClient.getCreatorSettings(userId.toString());
      return sortNotificationsSettings(settings.categories ?? []);
    },
    staleTime: Infinity,
    retry: false,
  });

const useNotificationSettingsQuery = definePageQuery({
  queryOptions: notificationSettingsQueryOptions,
});

export default function useCreatorNotificationsSettingsRequest(userId: number | undefined) {
  return useNotificationSettingsQuery({
    id: 'notificationSettings',
    purpose: 'data',
    requirement: 'optional',
    input: userId === undefined ? skipInput('anonymous') : readyInput(userId),
  });
}
