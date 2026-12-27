import type { FC, ReactNode } from 'react';
import { useCallback, useState } from 'react';
import { Card, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import useLocale from '@modules/charts-generic/context/useLocale';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useEventListener } from '@modules/monetization-shared/useEventListener';
import {
  makeFinanceAnalyticsSnapshotSummarySpecs,
  useChartAbnormalState,
  useFinanceAnalyticsCurrencyFormatter,
  useFinanceAnalyticsSnapshotLabels,
} from '../../hooks/useFinanceAnalyticsChartFormatters';
import useFinanceAnalyticsData from '../../hooks/useFinanceAnalyticsData';
import { getRangeEndingOn, getUtcToday } from './FinanceAnalyticsDateRangeControl';
import IncomingOutgoingChart from './IncomingOutgoingChart';

const RANGE_DAYS = 7;

const getRecentRange = () => getRangeEndingOn(getUtcToday(), RANGE_DAYS);

type RecentIncomingOutgoingChartProps = {
  /** Replaces the chart when its requests succeeded but the range has no data. */
  emptyState: ReactNode;
};

const RecentIncomingOutgoingChart: FC<RecentIncomingOutgoingChartProps> = ({ emptyState }) => {
  const locale = useLocale();
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  const [range, setRange] = useState(getRecentRange);
  const refreshRange = useCallback(() => {
    const recentRange = getRecentRange();
    setRange((current) =>
      current.endDate.getTime() === recentRange.endDate.getTime() ? current : recentRange,
    );
  }, []);
  useEventListener('focus', refreshRange);
  const { data, cashFlowState } = useFinanceAnalyticsData(range, { includeBalance: false });
  const formatCurrency = useFinanceAnalyticsCurrencyFormatter(locale);
  const abnormalState = useChartAbnormalState(cashFlowState, data !== null);
  const snapshotLabels = useFinanceAnalyticsSnapshotLabels();

  if (cashFlowState.isLoading) {
    return (
      <div className='flex justify-center'>
        <ProgressCircle variant='Indeterminate' ariaLabel={translate('Loading.WalletAnalytics')} />
      </div>
    );
  }
  if (data === null && !cashFlowState.isError) {
    return emptyState;
  }

  return (
    // `SingleChartCardContainer` has no title size prop; its title is the card's only `h6`.
    <div className='flex flex-col gap-medium [&_h6]:!text-title-large'>
      <div className='grid gap-medium [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]'>
        {makeFinanceAnalyticsSnapshotSummarySpecs(
          cashFlowState.isError ? undefined : data?.snapshot,
          { ...snapshotLabels, netIncomeUsd: translate('Label.TotalNetEarnings') },
          formatCurrency,
        ).map(({ key, description, summaryValue }) => (
          <Card key={key} variant='Standard' density='Compact'>
            <div className='flex flex-col gap-xsmall'>
              <span className='text-body-medium content-default'>{description}</span>
              <span className='text-heading-small content-emphasis'>{summaryValue}</span>
            </div>
          </Card>
        ))}
      </div>
      <IncomingOutgoingChart
        data={data}
        abnormalState={abnormalState}
        formatCurrency={formatCurrency}
        locale={locale}
        showSummary={false}
      />
    </div>
  );
};

export default RecentIncomingOutgoingChart;
