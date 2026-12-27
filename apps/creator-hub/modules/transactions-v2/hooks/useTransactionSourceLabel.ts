import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TransactionSource } from '../types';

const useTransactionSourceLabel = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const robloxLabel = tPendingTranslation(
    'Roblox',
    'Filter option for Roblox as counterparty',
    translationKey('Label.Roblox', TranslationNamespace.Wallet),
  );
  const robloxAdsLabel = tPendingTranslation(
    'Roblox Ads',
    'Name shown for Roblox Ads, a separate legal entity, as the counterparty of an ad purchase',
    translationKey('Label.RobloxAds', TranslationNamespace.Wallet),
  );
  const unknownLabel = tPendingTranslation(
    'Unknown',
    'Name shown for a transaction counterparty that could not be identified',
    translationKey('Label.UnknownSource', TranslationNamespace.Wallet),
  );
  return useCallback(
    (source: TransactionSource): string => {
      if (source.kind === 'platform') {
        return source.isAds ? robloxAdsLabel : robloxLabel;
      }
      if (source.kind === 'unknown') {
        return unknownLabel;
      }
      return source.displayName;
    },
    [robloxLabel, robloxAdsLabel, unknownLabel],
  );
};

export default useTransactionSourceLabel;
