import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import Authenticated from '@modules/authentication/Authenticated';
import GatedWalletFinanceLayout from '@modules/creator-wallets/components/GatedWalletFinanceLayout';
import WalletOnboardingExperience from '@modules/creator-wallets/components/WalletOnboardingExperience';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

const WalletTitle: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <>
      {tPendingTranslation(
        'Roblox Wallet',
        'Layout title for the Roblox Wallet onboarding page.',
        translationKey('Heading.Wallet', TranslationNamespace.Wallet),
      )}
    </>
  );
};

const RobloxCash: NextLayoutPage = () => {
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

RobloxCash.getPageLayout = (page) => (
  <GatedWalletFinanceLayout page={page} title={<WalletTitle />} />
);
RobloxCash.loggerConfig = { rosId: RosTeams.CreatorEconomy };

export default RobloxCash;
