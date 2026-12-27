import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import Authenticated from '@modules/authentication/Authenticated';
import getGatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import useRedirectGroupToRobloxWallet from '@modules/creator-wallets/hooks/useRedirectGroupToRobloxWallet';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import FinanceOverviewPage from '@modules/finance/components/FinanceOverviewPage';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import useSyncCreatorContextFromQuery from '@modules/transactions/hooks/useSyncCreatorContextFromQuery';

export const FinanceOverviewTitle: FunctionComponent = () => {
  const { translateWithNamespace } = useTranslation();
  return <span>{translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Overview')}</span>;
};

const FinanceOverview: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);
  // Honor a `?context=personal` wallet link by switching to personal context before the group
  // redirect.
  const { isResolving } = useSyncCreatorContextFromQuery();
  const isGroup = useRedirectGroupToRobloxWallet({ enabled: !isResolving });

  if (!ready || isGroup) {
    return <PageLoading />;
  }

  if (!isEnabled) {
    return <PageNotFound />;
  }

  // The context switch waits on the signed-in user's groups, so it resolves inside the login gate.
  return (
    <Authenticated>
      {isResolving ? (
        <PageLoading />
      ) : (
        <RAQIV2ClientProvider>
          <FinanceOverviewPage />
        </RAQIV2ClientProvider>
      )}
    </Authenticated>
  );
};

FinanceOverview.getPageLayout = (page) =>
  getGatedWalletFinanceLayout(page, { title: <FinanceOverviewTitle /> });
FinanceOverview.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default FinanceOverview;
