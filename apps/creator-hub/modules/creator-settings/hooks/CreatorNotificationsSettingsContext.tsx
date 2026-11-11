import type { FunctionComponent } from 'react';
import React, { createContext, useCallback, useMemo, useState } from 'react';
import type { CreatorNotificationCategory } from '@rbx/client-creator-settings/v1';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import { useAuthentication } from '@modules/authentication/providers';
import { creatorSettingsClient } from '@modules/clients/creatorSettings';
import { filterWalletGatedNotifications } from '../notifications-settings/utils/filterWalletGatedNotifications';
import { sortNotificationsSettings } from '../notifications-settings/utils/sortNotificationsSettings';

export interface TCreatorNotificationsSettingsContext {
  notificationSettings: CreatorNotificationCategory[];
  notificationsSettingsContextStored: boolean;
  notificationSettingsFailedToLoad: boolean;
  notificationSettingsContextLoading: boolean;
  getNotificationSettings: () => void;
  setNotificationSettings: React.Dispatch<React.SetStateAction<CreatorNotificationCategory[]>>;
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
  });

const CreatorNotificationsSettingsProvider: FunctionComponent<React.PropsWithChildren> = ({
  children,
}) => {
  const { user } = useAuthentication();
  const [currentNotificationSettings, setCurrentNotificationSettings] = useState<
    CreatorNotificationCategory[]
  >([]);
  const [stored, setStored] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [failedtoLoad, setFailedToLoad] = useState<boolean>(false);

  const userId = user?.id;
  const getSettings = useCallback(async () => {
    if (stored || userId == null) {
      return;
    }
    try {
      setFailedToLoad(false);
      setLoading(true);
      const creatorSettings = await creatorSettingsClient.getCreatorSettings(userId.toString());
      const sortedSettings = sortNotificationsSettings(creatorSettings.categories ?? []);
      setCurrentNotificationSettings(sortedSettings);
      setStored(true);
    } catch {
      setFailedToLoad(true);
      setStored(false);
    } finally {
      setLoading(false);
    }
  }, [userId, stored]);

  // Wallet rows stay hidden until the flag resolves, so no edit or save happens before it is known.
  const { ready: walletFlagReady, value: walletsEnabled } = useFlag(newCreatorWallets);
  const visibleNotificationSettings = useMemo(
    () => filterWalletGatedNotifications(currentNotificationSettings, walletsEnabled === true),
    [currentNotificationSettings, walletsEnabled],
  );

  const contextValue = useMemo(
    () => ({
      notificationSettings: visibleNotificationSettings,
      notificationsSettingsContextStored: stored,
      notificationSettingsFailedToLoad: failedtoLoad,
      notificationSettingsContextLoading: loading || !walletFlagReady,
      getNotificationSettings: getSettings,
      setNotificationSettings: setCurrentNotificationSettings,
    }),
    [visibleNotificationSettings, failedtoLoad, getSettings, loading, stored, walletFlagReady],
  );

  return (
    <CreatorNotificationsSettingsContext.Provider value={contextValue}>
      {children}
    </CreatorNotificationsSettingsContext.Provider>
  );
};

export default CreatorNotificationsSettingsProvider;
