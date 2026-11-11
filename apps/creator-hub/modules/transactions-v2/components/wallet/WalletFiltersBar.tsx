import { type FC, useCallback, useMemo, useState } from 'react';
import {
  Button,
  DateTimePicker,
  Dropdown,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useSupportedLocale } from '@modules/monetization-shared/date-picker-input/useSupportedLocale';
import {
  TRANSACTION_SORT_ORDERS,
  type TransactionDateRange,
  type TransactionSortOrder,
} from '../../types';
import { normalizeIntlLocale } from '../../utils/fixedPointFormatting';
import { getAllTimeStart } from '../../utils/transactionHistoryQuery';
import { type DownloadRange, openDownloadCsvDialog } from '../shared/DownloadCsvDialog';

const DateFormatOptions: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
};

interface DatePreset {
  key: string;
  label: string;
  getPresetRange: () => [Date, Date];
}

const isSortOrder = (value: string): value is TransactionSortOrder =>
  TRANSACTION_SORT_ORDERS.some((order) => order === value);

const daysAgo = (days: number): Date => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date;
};

const startOfWeek = (date: Date): Date => {
  const start = new Date(date);
  start.setDate(start.getDate() - start.getDay());
  return start;
};

const previousWeek = (): [Date, Date] => {
  const end = startOfWeek(daysAgo(0));
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 6);
  return [start, end];
};

const getAllTimePresetRange = (): [Date, Date] => [getAllTimeStart(), daysAgo(0)];

const formatRangeLabel = (
  range: TransactionDateRange,
  presets: readonly DatePreset[],
  allTimeLabel: string,
  defaultLabel: string,
  dateFormatter: Intl.DateTimeFormat,
): string => {
  if (!range.start && !range.end) {
    return allTimeLabel;
  }
  if (range.start && range.end) {
    const preset = presets.find(({ getPresetRange }) => {
      const [presetStart, presetEnd] = getPresetRange();
      return (
        range.start?.getTime() === presetStart.getTime() &&
        range.end?.getTime() === presetEnd.getTime()
      );
    });
    if (preset) {
      return preset.label;
    }
    if (range.start.getTime() === range.end.getTime()) {
      return dateFormatter.format(range.start);
    }
    return `${dateFormatter.format(range.start)} – ${dateFormatter.format(range.end)}`;
  }
  return defaultLabel;
};

export const getDefaultWalletDateRange = (): TransactionDateRange => {
  return { start: daysAgo(30), end: daysAgo(0) };
};

const getDefaultPickerRange = (): [Date | null, Date | null] => {
  const { start, end } = getDefaultWalletDateRange();
  return [start, end];
};

export interface WalletFiltersBarProps {
  sortOrder: TransactionSortOrder;
  dateRange: TransactionDateRange;
  onSortOrderChange: (sort: TransactionSortOrder) => void;
  onDateRangeChange: (range: TransactionDateRange) => void;
  onOpenFilters: () => void;
  onDownload: (range: DownloadRange, idempotencyKey: string) => Promise<unknown>;
  isDownloadDisabled?: boolean;
}

const WalletFiltersBar: FC<WalletFiltersBarProps> = ({
  sortOrder,
  dateRange,
  onSortOrderChange,
  onDateRangeChange,
  onOpenFilters,
  onDownload,
  isDownloadDisabled = false,
}) => {
  const [dateOpen, setDateOpen] = useState(false);
  const pickerLocale = useSupportedLocale();
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(normalizeIntlLocale(activeLocale), DateFormatOptions),
    [activeLocale],
  );
  const sortItems = useMemo(
    () => [
      {
        value: 'date_desc' as const,
        label: tPendingTranslation(
          'Date: Newest to oldest',
          'Sort wallet transactions by newest date',
          translationKey('Sort.DateNewest', TranslationNamespace.Wallet),
        ),
      },
      {
        value: 'date_asc' as const,
        label: tPendingTranslation(
          'Date: Oldest to newest',
          'Sort wallet transactions by oldest date',
          translationKey('Sort.DateOldest', TranslationNamespace.Wallet),
        ),
      },
      {
        value: 'amount_desc' as const,
        label: tPendingTranslation(
          'Amount: Highest to lowest',
          'Sort wallet transactions by highest amount',
          translationKey('Sort.AmountHighest', TranslationNamespace.Wallet),
        ),
      },
      {
        value: 'amount_asc' as const,
        label: tPendingTranslation(
          'Amount: Lowest to highest',
          'Sort wallet transactions by lowest amount',
          translationKey('Sort.AmountLowest', TranslationNamespace.Wallet),
        ),
      },
    ],
    [tPendingTranslation],
  );
  const allTimeLabel = tPendingTranslation(
    'All Time',
    'Wallet transaction date range with no bounds',
    translationKey('Date.AllTime', TranslationNamespace.Wallet),
  );
  const last7DaysLabel = tPendingTranslation(
    'Last 7 days',
    'Wallet transaction date range for the last seven days',
    translationKey('Date.Last7Days', TranslationNamespace.Wallet),
  );
  const last30DaysLabel = tPendingTranslation(
    'Last 30 days',
    'Wallet transaction date range for the last thirty days',
    translationKey('Date.Last30Days', TranslationNamespace.Wallet),
  );
  const last90DaysLabel = tPendingTranslation(
    'Last 90 days',
    'Wallet transaction date range for the last ninety days',
    translationKey('Date.Last90Days', TranslationNamespace.Wallet),
  );
  const todayLabel = tPendingTranslation(
    'Today',
    'Wallet transaction date range preset for today',
    translationKey('Date.Today', TranslationNamespace.Wallet),
  );
  const thisWeekLabel = tPendingTranslation(
    'This week',
    'Wallet transaction date range preset for the current week',
    translationKey('Date.ThisWeek', TranslationNamespace.Wallet),
  );
  const lastWeekLabel = tPendingTranslation(
    'Last week',
    'Wallet transaction date range preset for the previous week',
    translationKey('Date.LastWeek', TranslationNamespace.Wallet),
  );
  const thisMonthLabel = tPendingTranslation(
    'This month',
    'Wallet transaction date range preset for the current month',
    translationKey('Date.ThisMonth', TranslationNamespace.Wallet),
  );
  const lastMonthLabel = tPendingTranslation(
    'Last month',
    'Wallet transaction date range preset for the previous month',
    translationKey('Date.LastMonth', TranslationNamespace.Wallet),
  );
  const thisYearLabel = tPendingTranslation(
    'This year',
    'Wallet transaction date range preset for the current year',
    translationKey('Date.ThisYear', TranslationNamespace.Wallet),
  );
  const lastYearLabel = tPendingTranslation(
    'Last year',
    'Wallet transaction date range preset for the previous year',
    translationKey('Date.LastYear', TranslationNamespace.Wallet),
  );
  const rollingDatePresets = useMemo<DatePreset[]>(
    () => [
      {
        key: 'last7Days',
        label: last7DaysLabel,
        getPresetRange: (): [Date, Date] => [daysAgo(7), daysAgo(0)],
      },
      {
        key: 'last30Days',
        label: last30DaysLabel,
        getPresetRange: (): [Date, Date] => [daysAgo(30), daysAgo(0)],
      },
      {
        key: 'last90Days',
        label: last90DaysLabel,
        getPresetRange: (): [Date, Date] => [daysAgo(90), daysAgo(0)],
      },
      {
        key: 'allTime',
        label: allTimeLabel,
        getPresetRange: getAllTimePresetRange,
      },
    ],
    [allTimeLabel, last7DaysLabel, last30DaysLabel, last90DaysLabel],
  );
  const datePresets = useMemo<DatePreset[]>(
    () => [
      {
        key: 'today',
        label: todayLabel,
        getPresetRange: () => [daysAgo(0), daysAgo(0)],
      },
      {
        key: 'thisWeek',
        label: thisWeekLabel,
        getPresetRange: () => [startOfWeek(daysAgo(0)), daysAgo(0)],
      },
      {
        key: 'lastWeek',
        label: lastWeekLabel,
        getPresetRange: previousWeek,
      },
      {
        key: 'thisMonth',
        label: thisMonthLabel,
        getPresetRange: () => {
          const today = daysAgo(0);
          return [new Date(today.getFullYear(), today.getMonth(), 1), today];
        },
      },
      {
        key: 'lastMonth',
        label: lastMonthLabel,
        getPresetRange: () => {
          const today = daysAgo(0);
          return [
            new Date(today.getFullYear(), today.getMonth() - 1, 1),
            new Date(today.getFullYear(), today.getMonth(), 0),
          ];
        },
      },
      {
        key: 'thisYear',
        label: thisYearLabel,
        getPresetRange: () => {
          const today = daysAgo(0);
          return [new Date(today.getFullYear(), 0, 1), today];
        },
      },
      {
        key: 'lastYear',
        label: lastYearLabel,
        getPresetRange: () => {
          const year = daysAgo(0).getFullYear() - 1;
          return [new Date(year, 0, 1), new Date(year, 11, 31)];
        },
      },
      {
        key: 'allTime',
        label: allTimeLabel,
        getPresetRange: getAllTimePresetRange,
      },
    ],
    [
      allTimeLabel,
      lastMonthLabel,
      lastWeekLabel,
      lastYearLabel,
      thisMonthLabel,
      thisWeekLabel,
      thisYearLabel,
      todayLabel,
    ],
  );
  const dateLabel = formatRangeLabel(
    dateRange,
    [...datePresets, ...rollingDatePresets],
    allTimeLabel,
    last30DaysLabel,
    dateFormatter,
  );
  const sortLabel = tPendingTranslation(
    'Sort by {sortLabel}',
    'Accessible wallet transaction sort label',
    translationKey('Aria.SortTransactions', TranslationNamespace.Wallet),
    { sortLabel: sortItems.find((item) => item.value === sortOrder)?.label ?? '' },
  );
  const filterLabel = tPendingTranslation(
    'Filter by',
    'Action to open wallet transaction filters',
    translationKey('Action.FilterBy', TranslationNamespace.Wallet),
  );
  const datePickerLabels = useMemo(
    () => ({
      apply: tPendingTranslation(
        'OK',
        'Action to apply transaction filters',
        translationKey('Action.Ok', TranslationNamespace.Wallet),
      ),
      cancel: tPendingTranslation(
        'Cancel',
        'Cancel wallet transaction date range',
        translationKey('Action.CancelDate', TranslationNamespace.Wallet),
      ),
      resetAll: tPendingTranslation(
        'Reset',
        'Reset the wallet transaction date range',
        translationKey('Action.ResetDate', TranslationNamespace.Wallet),
      ),
      nextMonth: tPendingTranslation(
        'Next month',
        'Navigate to next month in date picker',
        translationKey('Action.NextMonth', TranslationNamespace.Wallet),
      ),
      previousMonth: tPendingTranslation(
        'Previous month',
        'Navigate to previous month in date picker',
        translationKey('Action.PreviousMonth', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
  const selectableDateRange = useMemo(
    () => (dateOpen ? { startDate: getAllTimeStart(), endDate: daysAgo(0) } : undefined),
    [dateOpen],
  );
  const handleDateChanged = useCallback(
    (start: Date | null | undefined, end: Date | null | undefined) => {
      const [allTimeStart, allTimeEnd] = getAllTimePresetRange();
      onDateRangeChange(
        start?.getTime() === allTimeStart.getTime() && end?.getTime() === allTimeEnd.getTime()
          ? { start: null, end: null }
          : { start: start ?? null, end: end ?? null },
      );
      setDateOpen(false);
    },
    [onDateRangeChange],
  );
  const handleDateCancel = useCallback(() => setDateOpen(false), []);
  const closeDownloadDialogLabel = tPendingTranslation(
    'Close download dialog',
    'Accessible label for closing the wallet transaction CSV dialog',
    translationKey('Aria.CloseDownloadDialog', TranslationNamespace.Wallet),
  );

  return (
    <div className='flex width-full items-center gap-small scroll-x [scrollbar-width:thin]'>
      <div className='min-width-[259px] shrink-0'>
        <Dropdown
          size='Medium'
          variant='Standard'
          value=''
          placeholder={sortLabel}
          ariaLabel={sortLabel}
          className='width-full'
          onValueChange={(value) => {
            if (isSortOrder(value)) {
              onSortOrderChange(value);
            }
          }}>
          <Menu>
            <MenuSection>
              {sortItems.map((item) => (
                <MenuItem key={item.value} value={item.value} title={item.label} />
              ))}
            </MenuSection>
          </Menu>
        </Dropdown>
      </div>
      <Button
        variant='Standard'
        size='Medium'
        onClick={onOpenFilters}
        aria-label={filterLabel}
        className='shrink-0'>
        {filterLabel}
      </Button>
      <div className='grow-1' />
      <Popover open={dateOpen} onOpenChange={setDateOpen}>
        <PopoverTrigger asChild>
          <Button
            variant='Standard'
            size='Medium'
            icon='icon-regular-calendar'
            className='!bg-none shrink-0 stroke-standard stroke-emphasis'
            aria-label={dateLabel}>
            {dateLabel}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side='bottom'
          align='end'
          sideOffset={4}
          collisionPadding={16}
          ariaLabel={tPendingTranslation(
            'Wallet date range',
            'Accessible label for wallet date range picker',
            translationKey('Aria.DateRange', TranslationNamespace.Wallet),
          )}
          className='max-height-[var(--radix-popover-content-available-height)] max-width-[var(--radix-popover-content-available-width)] scroll [overscroll-behavior:contain]'>
          <DateTimePicker
            variant='Dual'
            hasActions
            locale={pickerLocale}
            className='[&>div:nth-child(3)]:hidden'
            defaultDates={
              dateRange.start && dateRange.end ? [dateRange.start, dateRange.end] : undefined
            }
            labels={datePickerLabels}
            selectableDateRange={selectableDateRange}
            presets={datePresets}
            onChanged={handleDateChanged}
            onCancel={handleDateCancel}
            onReset={getDefaultPickerRange}
          />
        </PopoverContent>
      </Popover>
      <IconButton
        variant='Utility'
        size='Medium'
        icon='icon-regular-arrow-down-to-line'
        ariaLabel={tPendingTranslation(
          'Download transactions',
          'Accessible label for downloading wallet transactions',
          translationKey('Aria.DownloadTransactions', TranslationNamespace.Wallet),
        )}
        isDisabled={isDownloadDisabled}
        onClick={() =>
          openDownloadCsvDialog(dateLabel, closeDownloadDialogLabel, onDownload, 'wallet')
        }
        className='shrink-0'
      />
    </div>
  );
};

export default WalletFiltersBar;
