import { useCallback, useMemo } from 'react';
import {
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
      [FiatMovementType.Miscellaneous]: tPendingTranslation(
        'Miscellaneous',
        'Wallet transaction type for a balance adjustment that is not tied to a specific activity',
        translationKey('Type.Miscellaneous', TranslationNamespace.Wallet),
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
        'Ad spend',
        'Advertising spend transaction type',
        translationKey('Type.AdSpend', TranslationNamespace.Wallet),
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

  const withdrawalReturnedLabel = useMemo(
    () =>
      tPendingTranslation(
        'Withdrawal - Returned',
        'Wallet transaction type for money a bank sent back after a withdrawal had already been paid',
        translationKey('Type.WithdrawalReturned', TranslationNamespace.Wallet),
      ),
    [tPendingTranslation],
  );

  const transactionTypeLabel = useCallback(
    ({
      movementType,
      itemType,
      amount,
    }: Pick<FiatTransaction, 'movementType' | 'itemType' | 'amount'>): string => {
      if (movementType !== FiatMovementType.Withdrawal) {
        return movementLabels[movementType];
      }
      if (itemType === FiatTransactionItemType.Fee) {
        return withdrawalFeeLabel;
      }
      // A correction can also take money back out, which is not a return.
      if (itemType === FiatTransactionItemType.Correction && amount.direction === 'credit') {
        return withdrawalReturnedLabel;
      }
      return movementLabels[movementType];
    },
    [movementLabels, withdrawalFeeLabel, withdrawalReturnedLabel],
  );

  const statusLabel = useCallback(
    (status: FiatTransactionStatus): string => statusLabels[status],
    [statusLabels],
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

  const returnedOnDateLabel = useCallback(
    (date: string): string =>
      tPendingTranslation(
        'Returned {date}',
        'Link under a wallet withdrawal type to the row for money returned by the bank; {date} is the short month and day of the return, such as Oct 14',
        translationKey('Label.WithdrawalReturnedOnDate', TranslationNamespace.Wallet),
        { date },
      ),
    [tPendingTranslation],
  );

  const viewOriginalTransferLabel = useMemo(
    () =>
      tPendingTranslation(
        'View original transfer',
        'Link under a wallet withdrawal fee or returned row that opens the original withdrawal details',
        translationKey('Action.ViewOriginalTransfer', TranslationNamespace.Wallet),
      ),
    [tPendingTranslation],
  );

  return {
    movementLabel,
    transactionTypeLabel,
    statusLabel,
    relatedRobuxLabel,
    returnedOnDateLabel,
    viewOriginalTransferLabel,
  };
};

export default useWalletTransactionLabels;
