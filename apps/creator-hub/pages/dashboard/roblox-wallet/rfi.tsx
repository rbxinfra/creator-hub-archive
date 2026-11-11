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
  const isGroup = useRedirectGroupToRobloxWallet();
  if (!ready || isGroup) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  return (
    <Authenticated>
      <WalletRfiExperience />
    </Authenticated>
  );
};

RobloxWalletRfi.getPageLayout = (page) =>
  getGatedWalletFinanceLayout(page, { title: <TranslatedWalletRfiTitle /> });
RobloxWalletRfi.loggerConfig = { rosId: RosTeams.CreatorEconomy, tags: ['roblox-wallet'] };

export default RobloxWalletRfi;
