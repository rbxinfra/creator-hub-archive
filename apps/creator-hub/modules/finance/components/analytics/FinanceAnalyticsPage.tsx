import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { ChartAbnormalStatus } from '@rbx/analytics-ui';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import useLocale from '@modules/charts-generic/context/useLocale';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useEventListener } from '@modules/monetization-shared/useEventListener';
import useFinanceAnalyticsData, {
  type FinanceAnalyticsRequestState,
} from '../../hooks/useFinanceAnalyticsData';
import type { FinanceAnalyticsDateRange } from '../../types/financeAnalytics';
import BalanceOverTimeChart from './BalanceOverTimeChart';
import FinanceAnalyticsDateRangeControl, {
  ALL_TIME_RANGE_TYPE,
  type FinanceAnalyticsDateRangeType,
  getPresetRange,
  getRangeEndingOn,
} from './FinanceAnalyticsDateRangeControl';
import IncomingOutgoingChart from './IncomingOutgoingChart';

const DEFAULT_RANGE_DAYS = 28;
// The analytics gateway rejects daily queries spanning 2 years (730 days) or more.
const AVAILABLE_RANGE_DAYS = 729;

const getUtcToday = (): Date => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

const getMinStartDate = (today: Date) => getRangeEndingOn(today, AVAILABLE_RANGE_DAYS).startDate;

const useChartAbnormalState = (
  { isLoading, isError, isForbidden }: FinanceAnalyticsRequestState,
  hasData: boolean,
) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
  return useMemo(() => {
    if (isLoading) {
      return { status: ChartAbnormalStatus.Loading };
    }
    if (isForbidden) {
      return {
        status: ChartAbnormalStatus.NoAccess,
        description: translate('Message.NoAccess'),
        secondaryDescription: translate('Message.NoAccessSecondary'),
      };
    }
    if (isError) {
      return {
        status: ChartAbnormalStatus.Error,
        description: translate('Message.RequestFailed'),
        secondaryDescription: translate('Message.RequestFailedSecondary'),
      };
    }
    return hasData
      ? undefined
      : {
          status: ChartAbnormalStatus.NoData,
          description: translate('Message.NoDataForSelectedPeriod'),
        };
  }, [isLoading, isError, isForbidden, hasData, translate]);
};

type DateSelection = {
  rangeType: FinanceAnalyticsDateRangeType;
  range: FinanceAnalyticsDateRange;
};

const FinanceAnalyticsPage: FC = () => {
  const locale = useLocale();
  const [maxEndDate, setMaxEndDate] = useState(getUtcToday);
  const minStartDate = useMemo(() => getMinStartDate(maxEndDate), [maxEndDate]);
  const [dateSelection, setDateSelection] = useState<DateSelection>(() => ({
    rangeType: RAQIV2DateRangeType.Last28Days,
    range: getRangeEndingOn(maxEndDate, DEFAULT_RANGE_DAYS),
  }));
  const refreshToday = useCallback(() => {
    const today = getUtcToday();
    if (today.getTime() === maxEndDate.getTime()) {
      return;
    }
    setMaxEndDate(today);
    setDateSelection((selection) =>
      selection.rangeType === RAQIV2DateRangeType.Custom
        ? selection
        : {
            ...selection,
            range: getPresetRange(selection.rangeType, getMinStartDate(today), today),
          },
    );
  }, [maxEndDate]);
  useEventListener('focus', refreshToday);
  const { data, balanceState, cashFlowState } = useFinanceAnalyticsData(
    dateSelection.range,
    dateSelection.rangeType === ALL_TIME_RANGE_TYPE,
  );
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale],
  );
  const formatCurrency = useCallback(
    (value: number) => currencyFormatter.format(value),
    [currencyFormatter],
  );
  const handleDateRangeChange = useCallback(
    (rangeType: FinanceAnalyticsDateRangeType, range: FinanceAnalyticsDateRange) => {
      setDateSelection({ rangeType, range });
    },
    [],
  );
  const balanceAbnormalState = useChartAbnormalState(balanceState, Boolean(data?.balanceSummary));
  const cashFlowAbnormalState = useChartAbnormalState(cashFlowState, data !== null);

  return (
    <div className='flex width-full max-width-[1086px] flex-col gap-xlarge'>
      <FinanceAnalyticsDateRangeControl
        rangeType={dateSelection.rangeType}
        range={dateSelection.range}
        minStartDate={minStartDate}
        maxEndDate={maxEndDate}
        onChange={handleDateRangeChange}
      />

      <div className='flex flex-col gap-large'>
        <BalanceOverTimeChart
          data={data}
          abnormalState={balanceAbnormalState}
          formatCurrency={formatCurrency}
          locale={locale}
          includesToday={dateSelection.range.endDate.getTime() === maxEndDate.getTime()}
        />
        <IncomingOutgoingChart
          data={data}
          abnormalState={cashFlowAbnormalState}
          formatCurrency={formatCurrency}
          locale={locale}
        />
      </div>
    </div>
  );
};

export default withTranslation(FinanceAnalyticsPage, [TranslationNamespace.Wallet]);
