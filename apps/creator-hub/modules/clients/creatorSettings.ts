import type {
  GetAllCreatorNotificationSettingsResponse,
  CreatorNotification,
  UnsubscribeChoice,
  GenericCreatorSettingType,
  GetGenericCreatorSettingsByUserIdAndSettingTypeResponse,
  V2SettingsUserUserIdSettingSettingTypePatchRequest,
  UpdateOrCreateGenericCreatorSettingsByUserIdAndSettingTypeResponse,
  V1NotificationsSettingsPatchOperationRequest,
  V1NotificationsSettingsPostOperationRequest,
  GetAllGenericCreatorSettingsByUserIdResponse,
} from '@rbx/client-creator-settings/v1';
import { CreatorSettingsAPIApi } from '@rbx/client-creator-settings/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('creator-settings', 'bedev2');

const creatorSettingsApi = new CreatorSettingsAPIApi(configuration);

// Note (mbae, 03/17/23): There's a limitation in the backend that forces them to
// expose notification channel as a string instead of an enum. This type is made
// to temporarily mitigate that problem.
export type NotificationChannel = 'Email' | 'Webhook';

/**
 * Creator Settings APIs that specifically use SENDR
 */
export const creatorSettingsClient = {
  getCreatorSettings: (
    userId: string,
    notificationChannels?: Array<NotificationChannel>,
  ): Promise<GetAllCreatorNotificationSettingsResponse> => {
    const getCreatorSettingsRequest: V1NotificationsSettingsPostOperationRequest = {
      v1NotificationsSettingsPostRequest: {
        userId: Number(userId),
        notificationChannels,
      },
    };

    return creatorSettingsApi.v1NotificationsSettingsPost(getCreatorSettingsRequest);
  },
  updateCreatorSettings: async (
    userId: string,
    notificationsSettings: CreatorNotification[],
  ): Promise<void> => {
    const updateCreatorSettingsRequest: V1NotificationsSettingsPatchOperationRequest = {
      v1NotificationsSettingsPatchRequest: {
        userId: Number(userId),
        notificationsSettings,
      },
    };

    await creatorSettingsApi.v1NotificationsSettingsPatch(updateCreatorSettingsRequest);
  },
  validateUnsubscribeRequest: async (
    hash: string,
    userId: string,
    notificationType?: string,
  ): Promise<void> => {
    await creatorSettingsApi.v1NotificationsValidatePost({
      v1NotificationsValidatePostRequest: {
        hash,
        userId: Number(userId),
        notificationType,
      },
    });
  },
  unsubscribeFromNotification: async (
    hash: string,
    userId: string,
    unsubscribeChoice: UnsubscribeChoice,
    notificationType?: string,
  ): Promise<void> => {
    await creatorSettingsApi.v1NotificationsUnsubscribePost({
      v1NotificationsUnsubscribePostRequest: {
        hash,
        userId: Number(userId),
        choice: unsubscribeChoice,
        notificationType,
      },
    });
  },
};

/**
 * Creator Settings APIs for generic settings
 */
export const genericCreatorSettingsClient = {
  getGenericCreatorSetting: (
    userId: number,
    settingType: GenericCreatorSettingType,
  ): Promise<GetGenericCreatorSettingsByUserIdAndSettingTypeResponse> => {
    const v2SettingsUserUserIdSettingSettingTypeGetRequest = {
      userId,
      settingType,
    };
    return creatorSettingsApi.v2SettingsUserUserIdSettingSettingTypeGet(
      v2SettingsUserUserIdSettingSettingTypeGetRequest,
    );
  },
  getGenericCreatorSettingsByUserId: (
    userId: number,
  ): Promise<GetAllGenericCreatorSettingsByUserIdResponse> => {
    const v2SettingsUserUserIdGetRequest = {
      userId,
    };
    return creatorSettingsApi.v2SettingsUserUserIdGet(v2SettingsUserUserIdGetRequest);
  },
  updateGenericCreatorSetting: (
    userId: number,
    settingType: GenericCreatorSettingType,
    settingValue: string,
  ): Promise<UpdateOrCreateGenericCreatorSettingsByUserIdAndSettingTypeResponse> => {
    const v2SettingsUserUserIdSettingSettingTypePatchRequest: V2SettingsUserUserIdSettingSettingTypePatchRequest =
      {
        userId,
        settingType,
        updateOrCreateGenericCreatorSettingsByUserIdAndSettingTypeRequest: {
          settingValue,
        },
      };
    return creatorSettingsApi.v2SettingsUserUserIdSettingSettingTypePatch(
      v2SettingsUserUserIdSettingSettingTypePatchRequest,
    );
  },
};
