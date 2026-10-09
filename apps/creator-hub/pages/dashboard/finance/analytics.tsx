import type { NextGetPageLayout, NextLayoutPage } from 'next';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import FinanceAnalyticsPage from '@modules/finance/components/analytics/FinanceAnalyticsPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const FinanceAnalyticsTitle = withTranslation(() => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  return <h1 className='text-heading-large margin-none'>{translate('Heading.Analytics')}</h1>;
}, [TranslationNamespace.Wallet]);

const FinanceAnalytics: NextLayoutPage = () => (
  <Authenticated>
    <RAQIV2ClientProvider>
      <FinanceAnalyticsPage />
    </RAQIV2ClientProvider>
  </Authenticated>
);

const getPageLayout: NextGetPageLayout = (page) => (
  <GatedWalletFinanceLayout page={page} title={<FinanceAnalyticsTitle />} />
);

FinanceAnalytics.getPageLayout = getPageLayout;
FinanceAnalytics.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default FinanceAnalytics;
