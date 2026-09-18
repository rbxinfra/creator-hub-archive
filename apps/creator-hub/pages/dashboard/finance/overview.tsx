import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import FinanceOverviewPage from '@modules/finance/components/FinanceOverviewPage';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

export const FinanceOverviewTitle: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <span>
      {tPendingTranslation(
        'Overview',
        'Title for the Creator Wallet finance overview.',
        translationKey('Heading.WalletOverview', TranslationNamespace.Wallet),
      )}
    </span>
  );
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
      <FinanceOverviewPage />
    </Authenticated>
  );
};

FinanceOverview.getPageLayout = (page) => (
  <GatedWalletFinanceLayout page={page} title={<FinanceOverviewTitle />} />
);
FinanceOverview.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default FinanceOverview;
