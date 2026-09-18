import { type FC, useMemo } from 'react';
import type { VirtualTransactionTotalsResponse } from '@rbx/client-transaction-history-api/v1';
import { Icon } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatFixedPointWholeNumber, formatWholeNumber } from '../../utils/fixedPointFormatting';

export interface VirtualSummaryCardsProps {
  totals: VirtualTransactionTotalsResponse;
}

const formatRobux = (value: string | undefined, locale: Locale) =>
  formatFixedPointWholeNumber((value ?? '0').replace(/^-/, ''), locale);

interface SummaryCardProps {
  title: string;
  value: string;
  withRobuxIcon?: boolean;
  withInfoIcon?: boolean;
}

const SummaryCard: FC<SummaryCardProps> = ({ title, value, withRobuxIcon, withInfoIcon }) => (
  <div className='bg-shift-200 radius-medium flex flex-col [flex:1_0_200px] min-width-[200px] padding-large gap-small'>
    <div className='flex items-center gap-small'>
      <span className='text-title-medium content-default'>{title}</span>
      {withInfoIcon && (
        <Icon
          name='icon-regular-circle-i'
          size='Small'
          className='content-muted'
          aria-hidden='true'
        />
      )}
    </div>
    <div className='flex items-center gap-xsmall'>
      {withRobuxIcon && (
        <Icon
          name='icon-regular-robux'
          size='Medium'
          className='content-emphasis'
          aria-hidden='true'
        />
      )}
      <span className='text-heading-medium content-emphasis'>{value}</span>
    </div>
  </div>
);

const VirtualSummaryCards: FC<VirtualSummaryCardsProps> = ({ totals }) => {
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const labels = useMemo(
    () => ({
      revenue: tPendingTranslation(
        'Total revenue',
        'Total incoming Robux transaction amount',
        translationKey('Summary.RobuxRevenue', TranslationNamespace.Wallet),
      ),
      expenses: tPendingTranslation(
        'Total expenses',
        'Total outgoing Robux transaction amount',
        translationKey('Summary.RobuxExpenses', TranslationNamespace.Wallet),
      ),
      count: tPendingTranslation(
        'Number of transactions',
        'Count of Robux transactions',
        translationKey('Summary.RobuxCount', TranslationNamespace.Wallet),
      ),
      pending: tPendingTranslation(
        'Pending',
        'Total pending Robux transaction amount',
        translationKey('Summary.PendingRobux', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  return (
    <section
      className='flex width-full scroll-x gap-large [scrollbar-width:thin]'
      aria-label={tPendingTranslation(
        'Robux transaction summary',
        'Accessible label for Robux summary cards',
        translationKey('Aria.RobuxSummary', TranslationNamespace.Wallet),
      )}>
      <SummaryCard
        title={labels.revenue}
        value={formatRobux(totals.revenueRobux, activeLocale)}
        withRobuxIcon
        withInfoIcon
      />
      <SummaryCard
        title={labels.expenses}
        value={formatRobux(totals.expensesRobux, activeLocale)}
        withRobuxIcon
      />
      <SummaryCard
        title={labels.count}
        value={formatWholeNumber(totals.transactionCount ?? 0, activeLocale)}
      />
      <SummaryCard
        title={labels.pending}
        value={formatRobux(totals.pendingRobux, activeLocale)}
        withRobuxIcon
        withInfoIcon
      />
    </section>
  );
};

export default VirtualSummaryCards;
