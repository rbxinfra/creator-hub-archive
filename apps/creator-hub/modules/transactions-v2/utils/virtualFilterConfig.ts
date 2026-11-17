import { useMemo } from 'react';
import {
  VirtualTransactionStatus,
  VirtualTransactionType,
} from '@rbx/client-transaction-history-api/v1';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TransactionFiltersConfig } from '../components/shared/TransactionFiltersDrawer';
import useVirtualTransactionLabels from '../hooks/useVirtualTransactionLabels';
import type { AmountRange } from '../types';
import { formatWholeNumber } from './fixedPointFormatting';

export const VirtualAmountRanges: readonly AmountRange[] = [
  { key: 'robux-1-15', minimumInclusive: '1', maximumInclusive: '15' },
  { key: 'robux-16-50', minimumInclusive: '16', maximumInclusive: '50' },
  { key: 'robux-51-250', minimumInclusive: '51', maximumInclusive: '250' },
  { key: 'robux-251-500', minimumInclusive: '251', maximumInclusive: '500' },
  { key: 'robux-501-1000', minimumInclusive: '501', maximumInclusive: '1000' },
  { key: 'robux-1001-plus', minimumInclusive: '1001' },
];

const VirtualStatusOrder = [
  VirtualTransactionStatus.Cleared,
  VirtualTransactionStatus.Pending,
  VirtualTransactionStatus.Refunded,
  VirtualTransactionStatus.Failed,
] as const;

export const useVirtualFilterConfig = (): TransactionFiltersConfig => {
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { typeLabel, statusLabel } = useVirtualTransactionLabels();
  return useMemo(
    () => ({
      statusField: 'virtualStatuses',
      showSourceFilter: true,
      showTransactionIdFilter: false,
      amountTooltip: tPendingTranslation(
        'Ranges matches both Robux earned and spent.',
        'Tooltip explaining that Robux amount ranges compare the absolute amount of incoming and outgoing transactions',
        translationKey('Tooltip.RobuxAmountRange', TranslationNamespace.Wallet),
      ),
      typeOptions: [
        {
          field: 'virtualTransactionTypes',
          value: VirtualTransactionType.ItemSale,
          label: typeLabel(VirtualTransactionType.ItemSale),
        },
        {
          field: 'virtualTransactionTypes',
          value: VirtualTransactionType.PublishingAdvanceRebate,
          label: typeLabel(VirtualTransactionType.PublishingAdvanceRebate),
        },
        {
          field: 'virtualTransactionTypes',
          value: VirtualTransactionType.AdSpend,
          label: typeLabel(VirtualTransactionType.AdSpend),
        },
        {
          field: 'virtualTransactionTypes',
          value: VirtualTransactionType.GroupPayout,
          label: typeLabel(VirtualTransactionType.GroupPayout),
        },
        {
          field: 'virtualTransactionTypes',
          value: VirtualTransactionType.CreatorRewards,
          label: typeLabel(VirtualTransactionType.CreatorRewards),
        },
        {
          field: 'flag',
          value: 'virtualRefunds',
          label: tPendingTranslation(
            'Refunds',
            'Robux transaction type filter option for refunded sales',
            translationKey('Type.Refunds', TranslationNamespace.Wallet),
          ),
        },
      ],
      statusOptions: VirtualStatusOrder.map((value) => ({ value, label: statusLabel(value) })),
      amountOptions: VirtualAmountRanges.map((range) => {
        const minimumLabel = formatWholeNumber(Number(range.minimumInclusive), activeLocale);
        if (range.maximumInclusive) {
          const maximumLabel = formatWholeNumber(Number(range.maximumInclusive), activeLocale);
          return {
            key: range.key,
            value: range.key,
            label: tPendingTranslation(
              '{minimum} - {maximum} Robux',
              'Robux amount range filter',
              translationKey('Filter.RobuxRange', TranslationNamespace.Wallet),
              {
                minimum: minimumLabel,
                maximum: maximumLabel,
              },
            ),
            boundIcon: 'icon-regular-robux' as const,
            minimumLabel,
            maximumLabel,
          };
        }

        return {
          key: range.key,
          value: range.key,
          label: tPendingTranslation(
            '{minimum} Robux or more',
            'Robux amount range filter',
            translationKey('Filter.RobuxMinimum', TranslationNamespace.Wallet),
            {
              minimum: minimumLabel,
            },
          ),
          boundIcon: 'icon-regular-robux' as const,
          minimumLabel,
          openEndedSuffix: tPendingTranslation(
            'or more',
            'Suffix for an open-ended Robux amount filter',
            translationKey('Filter.RobuxOrMore', TranslationNamespace.Wallet),
          ),
        };
      }),
    }),
    [activeLocale, statusLabel, tPendingTranslation, typeLabel],
  );
};
