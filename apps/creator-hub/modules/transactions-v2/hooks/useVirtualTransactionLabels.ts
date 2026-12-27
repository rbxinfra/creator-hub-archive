import { useCallback, useMemo } from 'react';
import {
  VirtualTransactionStatus,
  VirtualTransactionType,
} from '@rbx/client-transaction-history-api/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const useVirtualTransactionLabels = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  const typeLabels = useMemo<Record<VirtualTransactionType, string>>(
    () => ({
      [VirtualTransactionType.PrivateServerEngagementPayout]: tPendingTranslation(
        'Private server engagement payout',
        'Private server engagement payout transaction type',
        translationKey('Type.PrivateServerPayout', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.EngagementBasedPayout]: tPendingTranslation(
        'Engagement-based payout',
        'Engagement-based payout transaction type',
        translationKey('Type.EngagementPayout', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.PublishingAdvanceRebate]: tPendingTranslation(
        'Publishing rebates',
        'Robux transaction type for publishing advance rebates',
        translationKey('Type.PublishingRebates', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.GroupPayout]: tPendingTranslation(
        'Group payment',
        'Robux transaction type for group payouts',
        translationKey('Type.GroupPayment', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.SubscriptionRevshare]: tPendingTranslation(
        'Subscription revenue share',
        'Subscription revenue share transaction type',
        translationKey('Type.SubscriptionRevenue', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.AffiliatePayout]: tPendingTranslation(
        'Affiliate payout',
        'Affiliate payout transaction type',
        translationKey('Type.AffiliatePayout', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.CsAdjustment]: tPendingTranslation(
        'Customer support adjustment',
        'Customer support adjustment transaction type',
        translationKey('Type.SupportAdjustment', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.AdSpend]: tPendingTranslation(
        'Ad spend',
        'Advertising spend transaction type',
        translationKey('Type.AdSpend', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.RobloxSelectProgram]: tPendingTranslation(
        'Roblox Select program',
        'Roblox Select program transaction type',
        translationKey('Type.RobloxSelect', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.DevexCashout]: tPendingTranslation(
        'DevEx cash out',
        'DevEx cash out transaction type',
        translationKey('Type.DevexCashout', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.CurrencyTransferCommission]: tPendingTranslation(
        'Currency transfer commission',
        'Currency transfer commission transaction type',
        translationKey('Type.TransferCommission', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.CreatorRewards]: tPendingTranslation(
        'Creator Rewards',
        'Creator Rewards transaction type',
        translationKey('Type.CreatorRewards', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.ItemSale]: tPendingTranslation(
        'Item sale',
        'Item sale Robux transaction type',
        translationKey('Type.ItemSale', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.LicensingPayout]: tPendingTranslation(
        'Licensing payout',
        'Robux transaction type for licensing payouts',
        translationKey('Type.LicensingPayout', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.CreatorProceeds]: tPendingTranslation(
        'Creator proceeds',
        'Robux transaction type for creator proceeds',
        translationKey('Type.CreatorProceeds', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.Correction]: tPendingTranslation(
        'Correction',
        'Robux transaction type for ledger corrections',
        translationKey('Type.Correction', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.AdsRevshare]: tPendingTranslation(
        'Ads revenue share',
        'Robux transaction type for ads revenue share',
        translationKey('Type.AdsRevenueShare', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.RobloxPlusDeveloperBounty]: tPendingTranslation(
        'Roblox Plus developer bounty',
        'Robux transaction type for Roblox Plus developer bounties',
        translationKey('Type.RobloxPlusDeveloperBounty', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionType.Unknown]: tPendingTranslation(
        'Unknown',
        'Unknown Robux transaction type',
        translationKey('Type.Unknown', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  const statusLabels = useMemo<Record<VirtualTransactionStatus, string>>(
    () => ({
      [VirtualTransactionStatus.Pending]: tPendingTranslation(
        'Pending',
        'Pending Robux transaction status',
        translationKey('Status.RobuxPending', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionStatus.Cleared]: tPendingTranslation(
        'Cleared',
        'Cleared Robux transaction status',
        translationKey('Status.Cleared', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionStatus.Failed]: tPendingTranslation(
        'Failed',
        'Failed Robux transaction status',
        translationKey('Status.RobuxFailed', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionStatus.Refunded]: tPendingTranslation(
        'Refunded',
        'Refunded Robux transaction status',
        translationKey('Status.RobuxRefunded', TranslationNamespace.Wallet),
      ),
      [VirtualTransactionStatus.Unknown]: tPendingTranslation(
        'Unknown',
        'Unknown Robux transaction status',
        translationKey('Status.Unknown', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  const typeLabel = useCallback(
    (type: VirtualTransactionType): string => typeLabels[type],
    [typeLabels],
  );

  const statusLabel = useCallback(
    (status: VirtualTransactionStatus): string => statusLabels[status],
    [statusLabels],
  );

  return { typeLabel, statusLabel };
};

export default useVirtualTransactionLabels;
