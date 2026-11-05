import type { FunctionComponent, PropsWithChildren, ReactNode } from 'react';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import getFinanceLayout from '@modules/finance/getFinanceLayout';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';

const WalletFlagGate: FunctionComponent<PropsWithChildren> = ({ children }) => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);
  if (!ready) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  return <>{children}</>;
};

/**
 * Gates the page inside the shared finance layout. The layout must stay the outermost element so
 * switching between finance pages reuses the mounted layout and rail instead of remounting them.
 */
const getGatedWalletFinanceLayout = (page: ReactNode, { title }: { title: ReactNode }) =>
  getFinanceLayout(<WalletFlagGate>{page}</WalletFlagGate>, { title });

export default getGatedWalletFinanceLayout;
