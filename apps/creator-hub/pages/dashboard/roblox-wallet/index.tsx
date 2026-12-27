import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import Authenticated from '@modules/authentication/Authenticated';
import getGatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import WalletOnboardingExperience from '@modules/creator-wallets/components/WalletOnboardingExperience';
import WalletOnboardingTitle from '@modules/creator-wallets/components/WalletOnboardingTitle';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import useSyncCreatorContextFromQuery from '@modules/transactions/hooks/useSyncCreatorContextFromQuery';

const RobloxWallet: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);
  // Wallet links carry `?context=personal` so a creator last working in a group sees their personal
  // wallet instead of Group Wallet coming soon.
  const { isResolving } = useSyncCreatorContextFromQuery();
  if (!ready) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  // The context switch waits on the signed-in user's groups, so it resolves inside the login gate.
  return (
    <Authenticated>{isResolving ? <PageLoading /> : <WalletOnboardingExperience />}</Authenticated>
  );
};

RobloxWallet.getPageLayout = (page) =>
  getGatedWalletFinanceLayout(page, { title: <WalletOnboardingTitle />, blockInRobloxApp: true });
RobloxWallet.loggerConfig = { rosId: RosTeams.CreatorEconomy, tags: ['roblox-wallet'] };

export default RobloxWallet;
