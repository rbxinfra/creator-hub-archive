import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { RobloxWalletRoute } from '../consts/robloxWalletRoutes';

/**
 * Group wallets aren't available yet, so a personal wallet page sends a group to the Roblox Wallet
 * page instead. Returns whether a group is selected, so the page can render a loader meanwhile.
 */
const useRedirectGroupToRobloxWallet = () => {
  const router = useRouter();
  const isGroup = Boolean(useCurrentGroup());

  useEffect(() => {
    if (isGroup) {
      router.replace(RobloxWalletRoute).catch(() => undefined);
    }
  }, [isGroup, router]);

  return isGroup;
};

export default useRedirectGroupToRobloxWallet;
