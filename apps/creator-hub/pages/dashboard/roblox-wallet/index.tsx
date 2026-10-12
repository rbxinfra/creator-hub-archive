import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import WalletOnboardingExperience from '@modules/creator-wallets/components/WalletOnboardingExperience';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

const WalletTitle: FunctionComponent = () => {
  const { translateWithNamespace } = useTranslation();
  return <>{translateWithNamespace(TranslationNamespace.Navigation, 'Heading.RobloxWallet')}</>;
};

const RobloxWallet: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);
  if (!ready) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  return (
    <Authenticated>
      <WalletOnboardingExperience />
    </Authenticated>
  );
};

RobloxWallet.getPageLayout = (page) => (
  <GatedWalletFinanceLayout page={page} title={<WalletTitle />} />
);
RobloxWallet.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default RobloxWallet;
