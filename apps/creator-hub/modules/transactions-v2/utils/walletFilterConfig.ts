import { useMemo } from 'react';
import {
  EarningsSource,
  FiatMovementType,
  FiatTransactionStatus,
} from '@rbx/client-transaction-history-api/v1';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TransactionFiltersConfig } from '../components/shared/TransactionFiltersDrawer';
import useWalletTransactionLabels from '../hooks/useWalletTransactionLabels';
import type { AmountRange } from '../types';
import { formatFixedPointCurrencyMagnitude } from './fixedPointFormatting';

interface WalletAmountBucket {
  key: string;
  minimum: number;
  /** Exclusive upper bound in whole dollars; the label shows the cent below it. */
  below?: number;
}

const WalletAmountBuckets: readonly WalletAmountBucket[] = [
  { key: 'usd-0-5', minimum: 0, below: 5 },
  { key: 'usd-5-10', minimum: 5, below: 10 },
  { key: 'usd-10-25', minimum: 10, below: 25 },
  { key: 'usd-25-50', minimum: 25, below: 50 },
  { key: 'usd-50-150', minimum: 50, below: 150 },
  { key: 'usd-150-plus', minimum: 150 },
];

// Transaction history stores fiat amounts with 18 decimal places and turns an inclusive maximum
// into an exclusive one by adding 1 at that precision, so this sends exactly `amount < below`.
const inclusiveMaximumBelow = (below: number): string => `${below - 1}.999999999999999999`;

export const WalletAmountRanges: readonly AmountRange[] = WalletAmountBuckets.map(
  ({ key, minimum, below }) => ({
    key,
    minimumInclusive: String(minimum),
    ...(below === undefined ? {} : { maximumInclusive: inclusiveMaximumBelow(below) }),
  }),
);

const WalletStatusOrder = [
  FiatTransactionStatus.Paid,
  FiatTransactionStatus.Pending,
  FiatTransactionStatus.Failed,
  FiatTransactionStatus.Refunded,
] as const;

export const useWalletFilterConfig = (): TransactionFiltersConfig => {
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { earningsLabel, movementLabel, statusLabel } = useWalletTransactionLabels();
  return useMemo(
    () => ({
      statusField: 'fiatStatuses',
      transactionIdKind: 'wallet',
      amountTooltip: tPendingTranslation(
        'Ranges match both money earned and spent.',
        'Tooltip explaining that wallet amount ranges compare the absolute amount of incoming and outgoing transactions',
        translationKey('Tooltip.WalletAmountRange', TranslationNamespace.Wallet),
      ),
      typeOptions: [
        {
          field: 'fiatMovementTypes',
          value: FiatMovementType.WalletPayout,
          label: movementLabel(FiatMovementType.WalletPayout),
        },
        {
          field: 'earningsSources',
          value: EarningsSource.GroupPayment,
          label: earningsLabel(EarningsSource.GroupPayment),
        },
        {
          field: 'fiatMovementTypes',
          value: FiatMovementType.RobuxPurchase,
          label: movementLabel(FiatMovementType.RobuxPurchase),
        },
        {
          field: 'fiatMovementTypes',
          value: FiatMovementType.AdPurchase,
          label: movementLabel(FiatMovementType.AdPurchase),
        },
        {
          field: 'earningsSources',
          value: EarningsSource.CreatorEarning,
          label: tPendingTranslation(
            'Creator store',
            'Wallet transaction type filter option for Creator Store earnings',
            translationKey('Earning.CreatorStore', TranslationNamespace.Wallet),
          ),
        },
      ],
      statusOptions: WalletStatusOrder.map((value) => ({ value, label: statusLabel(value) })),
      amountOptions: WalletAmountBuckets.map(({ key, minimum, below }) => {
        const minimumLabel = formatFixedPointCurrencyMagnitude(
          String(minimum),
          'USD',
          activeLocale,
        );
        if (below !== undefined) {
          return {
            key,
            value: key,
            label: tPendingTranslation(
              '{minimum} - {maximum}',
              'Wallet amount range filter option; {minimum} and {maximum} are formatted USD amounts',
              translationKey('Filter.WalletAmountBucketRange', TranslationNamespace.Wallet),
              {
                minimum: minimumLabel,
                maximum: formatFixedPointCurrencyMagnitude(`${below - 1}.99`, 'USD', activeLocale),
              },
            ),
          };
        }

        return {
          key,
          value: key,
          label: tPendingTranslation(
            '{minimum} or more',
            'Open-ended wallet amount range filter option; {minimum} is a formatted USD amount',
            translationKey('Filter.WalletAmountBucketMinimum', TranslationNamespace.Wallet),
            { minimum: minimumLabel },
          ),
        };
      }),
    }),
    [activeLocale, earningsLabel, movementLabel, statusLabel, tPendingTranslation],
  );
};
