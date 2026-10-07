import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { ChartAbnormalStatus } from '@rbx/analytics-ui';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import useLocale from '@modules/charts-generic/context/useLocale';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useEventListener } from '@modules/monetization-shared/useEventListener';
import useFinanceAnalyticsData from '../../hooks/useFinanceAnalyticsData';
import type { FinanceAnalyticsDateRange } from '../../types/financeAnalytics';
import BalanceOverTimeChart from './BalanceOverTimeChart';
import FinanceAnalyticsDateRangeControl, {
  type FinanceAnalyticsDateRangeType,
  getPresetRange,
  getRangeEndingOn,
} from './FinanceAnalyticsDateRangeControl';
import IncomingOutgoingChart from './IncomingOutgoingChart';

const DEFAULT_RANGE_DAYS = 28;
const AVAILABLE_RANGE_DAYS = 730;

const getUtcToday = (): Date => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

const getMinStartDate = (today: Date) => getRangeEndingOn(today, AVAILABLE_RANGE_DAYS).startDate;

type DateSelection = {
  rangeType: FinanceAnalyticsDateRangeType;
  range: FinanceAnalyticsDateRange;
};

const FinanceAnalyticsPage: FC = () => {
  const locale = useLocale();
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Wallet);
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
  const { data, isLoading, isError } = useFinanceAnalyticsData(dateSelection.range);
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
  const abnormalStatus = isLoading
    ? ChartAbnormalStatus.Loading
    : isError
      ? ChartAbnormalStatus.Error
      : data === null
        ? ChartAbnormalStatus.NoData
        : undefined;
  const noDataDescription = translate('Message.NoDataForSelectedPeriod');
  const abnormalState = useMemo(
    () =>
      abnormalStatus
        ? {
            status: abnormalStatus,
            description:
              abnormalStatus === ChartAbnormalStatus.NoData ? noDataDescription : undefined,
          }
        : undefined,
    [abnormalStatus, noDataDescription],
  );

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
          abnormalState={abnormalState}
          formatCurrency={formatCurrency}
          locale={locale}
          includesToday={dateSelection.range.endDate.getTime() === maxEndDate.getTime()}
        />
        <IncomingOutgoingChart
          data={data}
          abnormalState={abnormalState}
          formatCurrency={formatCurrency}
          locale={locale}
        />
      </div>
    </div>
  );
};

export default withTranslation(FinanceAnalyticsPage, [TranslationNamespace.Wallet]);
