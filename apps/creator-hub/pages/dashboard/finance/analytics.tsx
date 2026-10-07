import type { FunctionComponent, ReactNode } from 'react';
import type { NextGetPageLayout, NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import { creatorWalletsAnalyticsPreview } from '@generated/flags/creatorBusiness';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import FinanceAnalyticsPage from '@modules/finance/components/analytics/FinanceAnalyticsPage';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const FinanceAnalyticsTitle = withTranslation(() => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  return <h1 className='text-heading-large margin-none'>{translate('Heading.Analytics')}</h1>;
}, [TranslationNamespace.Wallet]);

const FinanceAnalytics: NextLayoutPage = () => (
  <Authenticated>
    <FinanceAnalyticsPage />
  </Authenticated>
);

const FinanceAnalyticsLayout: FunctionComponent<{ page: ReactNode }> = ({ page }) => {
  const { ready, value: isPreviewEnabled } = useFlag(creatorWalletsAnalyticsPreview);
  if (!ready) {
    return <PageLoading />;
  }
  if (!isPreviewEnabled) {
    return <PageNotFound />;
  }
  return <GatedWalletFinanceLayout page={page} title={<FinanceAnalyticsTitle />} />;
};

const getPageLayout: NextGetPageLayout = (page) => <FinanceAnalyticsLayout page={page} />;

FinanceAnalytics.getPageLayout = getPageLayout;
FinanceAnalytics.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default FinanceAnalytics;
