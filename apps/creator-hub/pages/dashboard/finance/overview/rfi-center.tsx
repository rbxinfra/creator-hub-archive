import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { walletRfiCenter } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import Authenticated from '@modules/authentication/Authenticated';
import getGatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import WalletRfiCenter from '@modules/creator-wallets/components/WalletRfiCenter';
import useRedirectGroupToRobloxWallet from '@modules/creator-wallets/hooks/useRedirectGroupToRobloxWallet';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import useSyncCreatorContextFromQuery from '@modules/transactions/hooks/useSyncCreatorContextFromQuery';

const WalletRfiCenterTitle: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <span>
      {tPendingTranslation(
        'RFI Center',
        'Layout title and navigation label for the page where a creator answers requests for information about their Roblox Wallet.',
        translationKey('Heading.RfiCenter', TranslationNamespace.Wallet),
      )}
    </span>
  );
};

const TranslatedWalletRfiCenterTitle = withTranslation(WalletRfiCenterTitle, [
  TranslationNamespace.Wallet,
]);

const FinanceRfiCenter: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(walletRfiCenter);
  // Wallet notices link here with `?context=personal` so a creator last working in a group lands on
  // their personal requests instead of being redirected away.
  const { isResolving } = useSyncCreatorContextFromQuery();
  const isGroup = useRedirectGroupToRobloxWallet({ enabled: !isResolving });
  if (!ready || isGroup) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  // The context switch waits on the signed-in user's groups, so it resolves inside the login gate.
  return <Authenticated>{isResolving ? <PageLoading /> : <WalletRfiCenter />}</Authenticated>;
};

FinanceRfiCenter.getPageLayout = (page) =>
  getGatedWalletFinanceLayout(page, {
    title: <TranslatedWalletRfiCenterTitle />,
    blockInRobloxApp: true,
  });
FinanceRfiCenter.loggerConfig = { rosId: RosTeams.CreatorEconomy, tags: ['roblox-wallet'] };

export default FinanceRfiCenter;
