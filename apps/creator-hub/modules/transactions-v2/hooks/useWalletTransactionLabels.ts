import { useCallback, useMemo } from 'react';
import {
  EarningsSource,
  FiatMovementType,
  FiatTransactionItemType,
  FiatTransactionStatus,
} from '@rbx/client-transaction-history-api/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { FiatTransaction } from '../types';

const useWalletTransactionLabels = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  const movementLabels = useMemo<Record<FiatMovementType, string>>(
    () => ({
      [FiatMovementType.WalletPayout]: tPendingTranslation(
        'Wallet payout',
        'Wallet payout transaction type',
        translationKey('Type.WalletPayout', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.WalletDeposit]: tPendingTranslation(
        'Wallet deposit',
        'Wallet deposit transaction type',
        translationKey('Type.WalletDeposit', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.Refund]: tPendingTranslation(
        'Refund',
        'Wallet refund transaction type',
        translationKey('Type.Refund', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.Reversal]: tPendingTranslation(
        'Reversal',
        'Wallet reversal transaction type',
        translationKey('Type.Reversal', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.Adjustment]: tPendingTranslation(
        'Adjustment',
        'Wallet adjustment transaction type',
        translationKey('Type.Adjustment', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.Withdrawal]: tPendingTranslation(
        'Withdrawal',
        'Wallet withdrawal transaction type',
        translationKey('Type.Withdrawal', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.RobuxPurchase]: tPendingTranslation(
        'Robux purchase',
        'Wallet transaction type for buying Robux with wallet funds',
        translationKey('Type.RobuxPurchase', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.AdPurchase]: tPendingTranslation(
        'Ads purchase',
        'Wallet transaction type for buying ads with wallet funds',
        translationKey('Type.AdsPurchase', TranslationNamespace.Wallet),
      ),
      [FiatMovementType.Unknown]: tPendingTranslation(
        'Unknown',
        'Unknown Robux transaction type',
        translationKey('Type.Unknown', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  const statusLabels = useMemo<Record<FiatTransactionStatus, string>>(
    () => ({
      [FiatTransactionStatus.Pending]: tPendingTranslation(
        'Pending',
        'Pending wallet transaction status',
        translationKey('Status.Pending', TranslationNamespace.Wallet),
      ),
      [FiatTransactionStatus.Paid]: tPendingTranslation(
        'Paid',
        'Paid wallet transaction status',
        translationKey('Status.Paid', TranslationNamespace.Wallet),
      ),
      [FiatTransactionStatus.Failed]: tPendingTranslation(
        'Failed',
        'Failed wallet transaction status',
        translationKey('Status.Failed', TranslationNamespace.Wallet),
      ),
      [FiatTransactionStatus.Refunded]: tPendingTranslation(
        'Refunded',
        'Refunded wallet transaction status',
        translationKey('Status.Refunded', TranslationNamespace.Wallet),
      ),
      [FiatTransactionStatus.Unknown]: tPendingTranslation(
        'Unknown',
        'Unknown Robux transaction status',
        translationKey('Status.Unknown', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  const earningsLabels = useMemo<Record<EarningsSource, string>>(
    () => ({
      [EarningsSource.ItemSale]: tPendingTranslation(
        'Item sale',
        'Item sale earnings source',
        translationKey('Earning.ItemSale', TranslationNamespace.Wallet),
      ),
      [EarningsSource.GroupPayment]: tPendingTranslation(
        'Group payment',
        'Group payment earnings source',
        translationKey('Earning.GroupPayment', TranslationNamespace.Wallet),
      ),
      [EarningsSource.CreatorEarning]: tPendingTranslation(
        'Creator earning',
        'Creator earnings source',
        translationKey('Earning.CreatorEarning', TranslationNamespace.Wallet),
      ),
      [EarningsSource.Other]: tPendingTranslation(
        'Other',
        'Other wallet earnings source',
        translationKey('Earning.Other', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  const movementLabel = useCallback(
    (movement: FiatMovementType): string => movementLabels[movement],
    [movementLabels],
  );

  const withdrawalFeeLabel = useMemo(
    () =>
      tPendingTranslation(
        'Withdrawal - Fee',
        'Wallet transaction type for the fee charged on a withdrawal',
        translationKey('Type.WithdrawalFee', TranslationNamespace.Wallet),
      ),
    [tPendingTranslation],
  );

  const transactionTypeLabel = useCallback(
    ({ movementType, itemType }: Pick<FiatTransaction, 'movementType' | 'itemType'>): string =>
      itemType === FiatTransactionItemType.Fee && movementType === FiatMovementType.Withdrawal
        ? withdrawalFeeLabel
        : movementLabels[movementType],
    [movementLabels, withdrawalFeeLabel],
  );

  const statusLabel = useCallback(
    (status: FiatTransactionStatus): string => statusLabels[status],
    [statusLabels],
  );

  const earningsLabel = useCallback(
    (source: EarningsSource): string => earningsLabels[source],
    [earningsLabels],
  );

  const relatedRobuxLabel = useCallback(
    (count: number): string =>
      count === 1
        ? tPendingTranslation(
            '1 Robux transaction',
            'Link to a single Robux transaction related to a wallet transaction',
            translationKey('Label.RelatedRobuxTransaction', TranslationNamespace.Wallet),
          )
        : tPendingTranslation(
            '{count} Robux transactions',
            'Link to Robux transactions related to a wallet transaction; {count} is the transaction count',
            translationKey('Label.RelatedRobuxTransactionsLink', TranslationNamespace.Wallet),
            { count: String(count) },
          ),
    [tPendingTranslation],
  );

  return { movementLabel, transactionTypeLabel, statusLabel, earningsLabel, relatedRobuxLabel };
};

export default useWalletTransactionLabels;
