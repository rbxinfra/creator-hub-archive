import { type FunctionComponent, useCallback } from 'react';
import type { NextGetPageLayout, NextLayoutPage } from 'next';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import FinanceAnalyticsPage from '@modules/finance/components/analytics/FinanceAnalyticsPage';
import useWalletAccountAccess from '@modules/finance/hooks/useWalletAccountAccess';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const FinanceAnalyticsTitle = withTranslation(() => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  return <h1 className='text-heading-large margin-none'>{translate('Heading.Analytics')}</h1>;
}, [TranslationNamespace.Wallet]);

const WalletAccountGatedAnalytics: FunctionComponent = () => {
  const { hasWalletAccount, isLoading, isLoadingError, refetch } = useWalletAccountAccess();
  const retry = useCallback(() => {
    refetch().catch(() => undefined);
  }, [refetch]);

  if (isLoading) {
    return <PageLoading />;
  }
  if (isLoadingError) {
    return <LoadError onReload={retry} />;
  }
  if (!hasWalletAccount) {
    return <PageNotFound />;
  }
  return (
    <RAQIV2ClientProvider>
      <FinanceAnalyticsPage />
    </RAQIV2ClientProvider>
  );
};

const FinanceAnalytics: NextLayoutPage = () => (
  <Authenticated>
    <WalletAccountGatedAnalytics />
  </Authenticated>
);

const getPageLayout: NextGetPageLayout = (page) => (
  <GatedWalletFinanceLayout page={page} title={<FinanceAnalyticsTitle />} />
);

FinanceAnalytics.getPageLayout = getPageLayout;
FinanceAnalytics.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default FinanceAnalytics;
