import type { CreatorNotificationCategory } from '@rbx/client-creator-settings/v1';

// Shown only to creators in the Roblox Wallet rollout. Remove once newCreatorWallets is fully on.
const walletGatedNotificationTypes = new Set(['CreatorWalletUpdate']);

/**
 * Drops wallet-only notification types, and any category left empty, for creators outside the
 * Roblox Wallet rollout.
 */
export const filterWalletGatedNotifications = (
  categories: CreatorNotificationCategory[],
  isWalletEnabled: boolean,
): CreatorNotificationCategory[] =>
  isWalletEnabled
    ? categories
    : categories
        .map((category) => ({
          ...category,
          notifications: category.notifications?.filter(
            (notification) =>
              !walletGatedNotificationTypes.has(notification.notificationType ?? ''),
          ),
        }))
        .filter((category) => (category.notifications?.length ?? 0) > 0);
