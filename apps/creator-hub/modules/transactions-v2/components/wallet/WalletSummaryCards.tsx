import { type FC, useMemo } from 'react';
import type { FiatTransactionTotalsResponse } from '@rbx/client-transaction-history-api/v1';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  formatFixedPointCurrencyMagnitude,
  formatWholeNumber,
} from '../../utils/fixedPointFormatting';
import TransactionSummaryCards from '../shared/TransactionSummaryCards';

export interface WalletSummaryCardsProps {
  totals?: FiatTransactionTotalsResponse;
  isLoading?: boolean;
}

const WalletSummaryCards: FC<WalletSummaryCardsProps> = ({ totals, isLoading = false }) => {
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const items = useMemo(
    () => [
      {
        key: 'incoming',
        label: tPendingTranslation(
          'Total incoming',
          'Total incoming wallet transaction amount',
          translationKey('Summary.TotalIncoming', TranslationNamespace.Wallet),
        ),
        value: formatFixedPointCurrencyMagnitude(
          totals?.incomingAmount?.value ?? '0',
          totals?.incomingAmount?.currency ?? 'USD',
          activeLocale,
        ),
        withInfoIcon: true,
      },
      {
        key: 'outgoing',
        label: tPendingTranslation(
          'Total outgoing',
          'Total outgoing wallet transaction amount',
          translationKey('Summary.TotalOutgoing', TranslationNamespace.Wallet),
        ),
        value: formatFixedPointCurrencyMagnitude(
          (totals?.outgoingAmount?.value ?? '0').replace(/^-/, ''),
          totals?.outgoingAmount?.currency ?? 'USD',
          activeLocale,
        ),
      },
      {
        key: 'count',
        label: tPendingTranslation(
          'Number of transactions',
          'Count of wallet transactions',
          translationKey('Summary.TransactionCount', TranslationNamespace.Wallet),
        ),
        value: formatWholeNumber(totals?.transactionCount ?? 0, activeLocale),
      },
    ],
    [activeLocale, tPendingTranslation, totals],
  );
  return (
    <TransactionSummaryCards
      items={items}
      isLoading={isLoading || totals === undefined}
      ariaLabel={tPendingTranslation(
        'Wallet transaction summary',
        'Accessible label for wallet summary cards',
        translationKey('Aria.TransactionSummary', TranslationNamespace.Wallet),
      )}
    />
  );
};

export default WalletSummaryCards;
