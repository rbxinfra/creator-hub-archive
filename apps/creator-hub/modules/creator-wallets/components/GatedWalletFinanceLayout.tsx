import type { FunctionComponent, ReactNode } from 'react';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import getFinanceLayout from '@modules/finance/getFinanceLayout';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';

interface GatedWalletFinanceLayoutProps {
  page: ReactNode;
  title: ReactNode;
}

const GatedWalletFinanceLayout: FunctionComponent<GatedWalletFinanceLayoutProps> = ({
  page,
  title,
}) => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);
  if (!ready) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  return getFinanceLayout(page, { title });
};

export default GatedWalletFinanceLayout;
