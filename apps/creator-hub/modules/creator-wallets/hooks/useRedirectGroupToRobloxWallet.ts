import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { RobloxWalletRoute } from '../consts/robloxWalletRoutes';

/**
 * Group wallets aren't available yet, so a personal wallet page sends a group to the Roblox Wallet
 * page instead. Returns whether a group is selected, so the page can render a loader meanwhile.
 *
 * Pass `enabled: false` while a creator context deep link (`?context=personal`, `?userId`, or
 * `?groupId`) is still being applied, so the previously selected group doesn't redirect away (and
 * drop the link) before the switch lands.
 */
const useRedirectGroupToRobloxWallet = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const router = useRouter();
  const isGroup = Boolean(useCurrentGroup());

  useEffect(() => {
    if (enabled && isGroup) {
      router.replace(RobloxWalletRoute).catch(() => undefined);
    }
  }, [enabled, isGroup, router]);

  return isGroup;
};

export default useRedirectGroupToRobloxWallet;
