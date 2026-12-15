import type { CreatorNotificationCategory } from '@rbx/client-creator-settings/v1';
import { NotificationPreferenceStatus } from '@rbx/client-creator-settings/v1';

const updateSettings = (
  categoryIndex: number,
  settingIndex: number,
  channelIndex: number,
  editedNotificationSettings: CreatorNotificationCategory[],
): CreatorNotificationCategory[] => {
  const newSettings = structuredClone(editedNotificationSettings);
  const preference =
    newSettings[categoryIndex].notifications?.[settingIndex]?.notificationChannelPreferences?.[
      channelIndex
    ];

  if (preference?.status !== undefined) {
    preference.status =
      preference.status === NotificationPreferenceStatus.All ||
      preference.status === NotificationPreferenceStatus.Personalized
        ? NotificationPreferenceStatus.None
        : NotificationPreferenceStatus.All;
  }

  return newSettings;
};

export default updateSettings;
