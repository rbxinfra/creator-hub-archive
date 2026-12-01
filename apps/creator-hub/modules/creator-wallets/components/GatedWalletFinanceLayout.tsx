import type { FunctionComponent, PropsWithChildren, ReactNode } from 'react';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import getFinanceLayout from '@modules/finance/getFinanceLayout';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import { useIsInRobloxApp } from '../hooks/useOpenInSystemBrowser';
import OpenInBrowserNotice from './OpenInBrowserNotice';

export const WalletFlagGate: FunctionComponent<
  PropsWithChildren<{ blockInRobloxApp: boolean }>
> = ({ blockInRobloxApp, children }) => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);
  const isInRobloxApp = useIsInRobloxApp();
  if (!ready || (blockInRobloxApp && isInRobloxApp === null)) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  if (blockInRobloxApp && isInRobloxApp) {
    return <OpenInBrowserNotice />;
  }
  return <>{children}</>;
};

/**
 * Gates the page inside the shared finance layout. The layout must stay the outermost element so
 * switching between finance pages reuses the mounted layout and rail instead of remounting them.
 * `blockInRobloxApp` replaces the page in the Roblox app, whose WebView blocks the wallet's legal
 * links.
 */
const getGatedWalletFinanceLayout = (
  page: ReactNode,
  { title, blockInRobloxApp = false }: { title: ReactNode; blockInRobloxApp?: boolean },
) =>
  getFinanceLayout(<WalletFlagGate blockInRobloxApp={blockInRobloxApp}>{page}</WalletFlagGate>, {
    title,
  });

export default getGatedWalletFinanceLayout;
