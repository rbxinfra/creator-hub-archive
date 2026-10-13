import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import WalletOnboardingExperience from '@modules/creator-wallets/components/WalletOnboardingExperience';
import WalletOnboardingTitle, {
  WalletOnboardingTitleProvider,
} from '@modules/creator-wallets/components/WalletOnboardingTitle';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';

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
  <WalletOnboardingTitleProvider>
    <GatedWalletFinanceLayout page={page} title={<WalletOnboardingTitle />} />
  </WalletOnboardingTitleProvider>
);
RobloxWallet.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default RobloxWallet;
