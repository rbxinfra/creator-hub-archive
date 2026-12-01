import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import Authenticated from '@modules/authentication/Authenticated';
import getGatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import WalletRfiExperience from '@modules/creator-wallets/components/WalletRfiExperience';
import useRedirectGroupToRobloxWallet from '@modules/creator-wallets/hooks/useRedirectGroupToRobloxWallet';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import useSyncCreatorContextFromQuery from '@modules/transactions/hooks/useSyncCreatorContextFromQuery';

const WalletRfiTitle: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <span>
      {tPendingTranslation(
        'Additional verification',
        'Layout title for the Roblox Wallet information request page.',
        translationKey('Heading.AdditionalVerification', TranslationNamespace.Wallet),
      )}
    </span>
  );
};

const TranslatedWalletRfiTitle = withTranslation(WalletRfiTitle, [TranslationNamespace.Wallet]);

const RobloxWalletRfi: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(newCreatorWallets);
  // Wallet emails and RFI notices link here with `?context=personal` so a creator last working in a
  // group lands on their personal request instead of being redirected away.
  const { isResolving } = useSyncCreatorContextFromQuery();
  const isGroup = useRedirectGroupToRobloxWallet({ enabled: !isResolving });
  if (!ready || isGroup) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  // The context switch waits on the signed-in user's groups, so it resolves inside the login gate.
  return <Authenticated>{isResolving ? <PageLoading /> : <WalletRfiExperience />}</Authenticated>;
};

RobloxWalletRfi.getPageLayout = (page) =>
  getGatedWalletFinanceLayout(page, {
    title: <TranslatedWalletRfiTitle />,
    blockInRobloxApp: true,
  });
RobloxWalletRfi.loggerConfig = { rosId: RosTeams.CreatorEconomy, tags: ['roblox-wallet'] };

export default RobloxWalletRfi;
