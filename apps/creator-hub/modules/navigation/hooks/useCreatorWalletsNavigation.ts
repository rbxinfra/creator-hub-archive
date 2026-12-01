import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import { RobloxWalletRoute } from '@modules/creator-wallets/consts/robloxWalletRoutes';
import { useOpenInSystemBrowser } from '@modules/creator-wallets/hooks/useOpenInSystemBrowser';

const useCreatorWalletsNavigation = () => {
  const { ready, value } = useFlag(newCreatorWallets);
  const { isInRobloxApp, openInSystemBrowser } = useOpenInSystemBrowser();

  return useMemo(
    () => ({
      visible: ready && value,
      ...(isInRobloxApp
        ? {
            onWalletClick: () => {
              openInSystemBrowser(RobloxWalletRoute, 'all_tools').catch(() => undefined);
            },
          }
        : {}),
    }),
    [isInRobloxApp, openInSystemBrowser, ready, value],
  );
};

export default useCreatorWalletsNavigation;
