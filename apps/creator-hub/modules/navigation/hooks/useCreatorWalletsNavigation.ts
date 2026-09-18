import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

const useCreatorWalletsNavigation = () => {
  const { ready, value } = useFlag(newCreatorWallets);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const overviewLabel = tPendingTranslation(
    'Overview',
    'Title for the Creator Wallet finance overview.',
    translationKey('Heading.WalletOverview', TranslationNamespace.Wallet),
  );
  const walletLabel = tPendingTranslation(
    'Roblox Wallet',
    'Finance navigation label for Creator Wallet onboarding.',
    translationKey('Label.WalletNavigation', TranslationNamespace.Wallet),
  );

  return useMemo(
    () => ({
      visible: ready && value,
      overviewLabel,
      walletLabel,
    }),
    [overviewLabel, ready, value, walletLabel],
  );
};

export default useCreatorWalletsNavigation;
