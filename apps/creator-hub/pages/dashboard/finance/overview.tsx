import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import FinanceOverviewPage from '@modules/finance/components/FinanceOverviewPage';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

export const FinanceOverviewTitle: FunctionComponent = () => {
  const { translateWithNamespace } = useTranslation();
  return <span>{translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Overview')}</span>;
};

const FinanceOverview: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);

  if (!ready) {
    return <PageLoading />;
  }

  if (!isEnabled) {
    return <PageNotFound />;
  }

  return (
    <Authenticated>
      <RAQIV2ClientProvider>
        <FinanceOverviewPage />
      </RAQIV2ClientProvider>
    </Authenticated>
  );
};

FinanceOverview.getPageLayout = (page) => (
  <GatedWalletFinanceLayout page={page} title={<FinanceOverviewTitle />} />
);
FinanceOverview.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default FinanceOverview;
