import { useMemo } from 'react';
import {
  EarningsSource,
  FiatMovementType,
  FiatTransactionStatus,
} from '@rbx/client-transaction-history-api/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TransactionFiltersConfig } from '../components/shared/TransactionFiltersDrawer';
import useWalletTransactionLabels from '../hooks/useWalletTransactionLabels';
import type { AmountRange } from '../types';

export const WalletAmountRanges: readonly AmountRange[] = [
  { key: 'usd-1-5', minimumInclusive: '1', maximumInclusive: '5' },
  { key: 'usd-6-10', minimumInclusive: '6', maximumInclusive: '10' },
  { key: 'usd-11-25', minimumInclusive: '11', maximumInclusive: '25' },
  { key: 'usd-26-50', minimumInclusive: '26', maximumInclusive: '50' },
  { key: 'usd-51-150', minimumInclusive: '51', maximumInclusive: '150' },
  { key: 'usd-150-plus', minimumInclusive: '150' },
];

export const useWalletFilterConfig = (): TransactionFiltersConfig => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { earningsLabel, movementLabel, statusLabel } = useWalletTransactionLabels();
  return useMemo(
    () => ({
      statusField: 'fiatStatuses',
      transactionIdKind: 'wallet',
      typeOptions: [
        ...[
          FiatMovementType.WalletPayout,
          FiatMovementType.WalletDeposit,
          FiatMovementType.Withdrawal,
          FiatMovementType.RobuxPurchase,
          FiatMovementType.Refund,
          FiatMovementType.Reversal,
          FiatMovementType.Adjustment,
        ].map((value) => ({
          field: 'fiatMovementTypes' as const,
          value,
          label: movementLabel(value),
        })),
        ...[
          EarningsSource.GroupPayment,
          EarningsSource.CreatorEarning,
          EarningsSource.ItemSale,
        ].map((value) => ({
          field: 'earningsSources' as const,
          value,
          label: earningsLabel(value),
        })),
      ],
      statusOptions: Object.values(FiatTransactionStatus)
        .filter((value) => value !== FiatTransactionStatus.Unknown)
        .map((value) => ({
          value,
          label: statusLabel(value),
        })),
      amountOptions: WalletAmountRanges.map((range) => {
        if (range.maximumInclusive) {
          return {
            key: range.key,
            value: range.key,
            label: tPendingTranslation(
              '${minimum} – ${maximum}',
              'Wallet amount range; values are fixed USD amounts',
              translationKey('Filter.AmountRange', TranslationNamespace.Wallet),
              {
                minimum: range.minimumInclusive,
                maximum: range.maximumInclusive,
              },
            ),
          };
        }

        return {
          key: range.key,
          value: range.key,
          label: tPendingTranslation(
            '${minimum} or more',
            'Wallet amount range; values are fixed USD amounts',
            translationKey('Filter.AmountMinimum', TranslationNamespace.Wallet),
            {
              minimum: range.minimumInclusive,
            },
          ),
        };
      }),
    }),
    [earningsLabel, movementLabel, statusLabel, tPendingTranslation],
  );
};
