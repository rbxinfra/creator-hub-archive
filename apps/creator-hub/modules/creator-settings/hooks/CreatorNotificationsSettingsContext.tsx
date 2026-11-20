import type { FunctionComponent } from 'react';
import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { CreatorNotificationCategory } from '@rbx/client-creator-settings/v1';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import { useAuthentication } from '@modules/authentication/providers';
import { filterWalletGatedNotifications } from '../notifications-settings/utils/filterWalletGatedNotifications';
import useCreatorNotificationsSettingsRequest, {
  emptyNotificationSettings,
  notificationSettingsQueryKey,
  notificationSettingsQueryOptions,
} from './useCreatorNotificationsSettingsRequest';

type NotificationSettingsRequest = ReturnType<typeof useCreatorNotificationsSettingsRequest>;

export interface TCreatorNotificationsSettingsContext {
  notificationSettings: CreatorNotificationCategory[];
  notificationsSettingsContextStored: boolean;
  notificationSettingsFailedToLoad: boolean;
  notificationSettingsContextLoading: boolean;
  getNotificationSettings: () => void;
  setNotificationSettings: React.Dispatch<React.SetStateAction<CreatorNotificationCategory[]>>;
  notificationSettingsRequest: NotificationSettingsRequest;
}

export const CreatorNotificationsSettingsContext =
  createContext<TCreatorNotificationsSettingsContext>({
    notificationSettings: [],
    notificationsSettingsContextStored: false,
    notificationSettingsFailedToLoad: false,
    notificationSettingsContextLoading: true,
    getNotificationSettings: () => {
      // do nothing
    },
    setNotificationSettings: () => {
      // also do nothing
    },
    notificationSettingsRequest: {
      id: 'notificationSettings',
      kind: 'query',
      purpose: 'data',
      requirement: 'optional',
      outcome: { kind: 'waiting', reason: 'prerequisite', waitingFor: [] },
    },
  });

const CreatorNotificationsSettingsProvider: FunctionComponent<React.PropsWithChildren> = ({
  children,
}) => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const request = useCreatorNotificationsSettingsRequest(userId);
  const currentNotificationSettings =
    request.outcome.kind === 'success' ? request.outcome.data : emptyNotificationSettings;

  const getSettings = useCallback(() => {
    if (userId !== undefined) {
      // fetchQuery shares in-flight work and returns fresh cached settings without another read.
      void queryClient.fetchQuery(notificationSettingsQueryOptions(userId)).catch(() => {});
    }
  }, [queryClient, userId]);

  const setCurrentNotificationSettings = useCallback<
    React.Dispatch<React.SetStateAction<CreatorNotificationCategory[]>>
  >(
    (settings) => {
      if (userId !== undefined) {
        queryClient.setQueryData<CreatorNotificationCategory[]>(
          notificationSettingsQueryKey(userId),
          (current) =>
            typeof settings === 'function'
              ? settings(current ?? emptyNotificationSettings)
              : settings,
        );
      }
    },
    [queryClient, userId],
  );

  // Wallet rows stay hidden until the flag resolves, so no edit or save happens before it is known.
  const { ready: walletFlagReady, value: walletsEnabled } = useFlag(newCreatorWallets);
  const visibleNotificationSettings = useMemo(
    () => filterWalletGatedNotifications(currentNotificationSettings, walletsEnabled === true),
    [currentNotificationSettings, walletsEnabled],
  );

  const notificationSettingsRequest = useMemo<NotificationSettingsRequest>(() => {
    if (request.outcome.kind !== 'success') {
      return request;
    }
    return {
      ...request,
      outcome:
        userId !== undefined && !walletFlagReady
          ? { kind: 'waiting', reason: 'prerequisite', waitingFor: [] }
          : { ...request.outcome, data: visibleNotificationSettings },
    };
  }, [request, userId, walletFlagReady, visibleNotificationSettings]);

  const contextValue = useMemo(
    () => ({
      notificationSettings: visibleNotificationSettings,
      notificationsSettingsContextStored:
        userId !== undefined && request.outcome.kind === 'success',
      notificationSettingsFailedToLoad: notificationSettingsRequest.outcome.kind === 'error',
      notificationSettingsContextLoading:
        notificationSettingsRequest.outcome.kind === 'waiting' ||
        notificationSettingsRequest.outcome.kind === 'blocked',
      getNotificationSettings: getSettings,
      setNotificationSettings: setCurrentNotificationSettings,
      notificationSettingsRequest,
    }),
    [
      visibleNotificationSettings,
      userId,
      request.outcome.kind,
      getSettings,
      setCurrentNotificationSettings,
      notificationSettingsRequest,
    ],
  );

  return (
    <CreatorNotificationsSettingsContext.Provider value={contextValue}>
      {children}
    </CreatorNotificationsSettingsContext.Provider>
  );
};

export default CreatorNotificationsSettingsProvider;

/** Subscribe to the layout's existing observer; pages do not mount another query. */
export function useCreatorSettingsLayoutRequests() {
  const { notificationSettingsRequest } = useContext(CreatorNotificationsSettingsContext);
  return { notificationSettings: notificationSettingsRequest };
}
