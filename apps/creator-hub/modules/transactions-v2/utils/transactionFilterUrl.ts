import type { ParsedUrlQuery } from 'node:querystring';
import {
  FiatTransactionStatus,
  VirtualTransactionStatus,
} from '@rbx/client-transaction-history-api/v1';
import type {
  TransactionFiltersConfig,
  TransactionTypeFilterOption,
} from '../components/shared/TransactionFiltersDrawer';
import { getDefaultWalletDateRange } from '../components/wallet/WalletFiltersBar';
import { DefaultPageSize, PageSizes } from '../constants/pagination';
import {
  EMPTY_WALLET_FILTER_STATE,
  TRANSACTION_SORT_ORDERS,
  type TransactionDateRange,
  type TransactionSortOrder,
  type TransactionSourceFilter,
  type TransactionTypeFlag,
  type WalletFilterState,
} from '../types';
import { getAllTimeStart } from './transactionHistoryQuery';

export const TRANSACTION_FILTER_QUERY_KEYS = [
  'ids',
  'source',
  'sourceIds',
  'types',
  'amount',
  'status',
  'start',
  'end',
  'dates',
  'sort',
  'limit',
] as const;

export type TransactionFilterQueryKey = (typeof TRANSACTION_FILTER_QUERY_KEYS)[number];
export type TransactionFilterQuery = Partial<Record<TransactionFilterQueryKey, string>>;

export interface TransactionFilterUrlState {
  filters: WalletFilterState;
  dateRange: TransactionDateRange;
  sortOrder: TransactionSortOrder;
  pageSize: number;
}

export const DefaultSortOrder: TransactionSortOrder = 'date_desc';

const AllDatesValue = 'all';
const ListSeparator = ',';
// Matches how ChipsInput splits pasted IDs.
const IdSeparator = /[,\s]+/;
// THA accepts at most 100 values per list, and IDs of up to 128 characters without control characters.
const MaxListValues = 100;
const IdPattern = /^[^\p{Cc}]{1,128}$/u;
const LocalDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const FlagTokens: Record<TransactionTypeFlag, string> = { virtualRefunds: 'refunds' };
const SourceValues: readonly TransactionSourceFilter[] = ['users', 'groups', 'roblox'];
const FiatStatusValues = Object.values(FiatTransactionStatus);
const VirtualStatusValues = Object.values(VirtualTransactionStatus);

const typeToken = (option: TransactionTypeFilterOption): string =>
  option.field === 'flag' ? FlagTokens[option.value] : option.value;

const isTypeSelected = (
  filters: WalletFilterState,
  option: TransactionTypeFilterOption,
): boolean => {
  switch (option.field) {
    case 'fiatMovementTypes':
      return filters.fiatMovementTypes.includes(option.value);
    case 'virtualTransactionTypes':
      return filters.virtualTransactionTypes.includes(option.value);
    case 'flag':
      return filters[option.value];
  }
  return false;
};

const hasSourceIds = (source: TransactionSourceFilter): boolean =>
  source === 'users' || source === 'groups';

const padDatePart = (value: number): string => String(value).padStart(2, '0');

const formatLocalDate = (date: Date): string =>
  `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;

const parseLocalDate = (value: string): Date | null => {
  const match = LocalDatePattern.exec(value);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, monthIndex, day);
  return date.getFullYear() === year && date.getMonth() === monthIndex && date.getDate() === day
    ? date
    : null;
};

const isDefaultDateRange = ({ start, end }: TransactionDateRange): boolean => {
  const defaults = getDefaultWalletDateRange();
  return (
    start !== null &&
    end !== null &&
    defaults.start !== null &&
    defaults.end !== null &&
    formatLocalDate(start) === formatLocalDate(defaults.start) &&
    formatLocalDate(end) === formatLocalDate(defaults.end)
  );
};

const firstValue = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const parseTokens = (
  value: string | string[] | undefined,
  separator: RegExp | string,
): string[] => {
  const raw = firstValue(value);
  if (!raw) {
    return [];
  }
  return [
    ...new Set(
      raw
        .split(separator)
        .map((token) => token.trim())
        .filter(Boolean),
    ),
  ];
};

const parseIds = (value: string | string[] | undefined): string[] =>
  parseTokens(value, IdSeparator)
    .filter((id) => IdPattern.test(id))
    .slice(0, MaxListValues);

const parseDateRange = (query: ParsedUrlQuery): TransactionDateRange => {
  if (firstValue(query.dates) === AllDatesValue) {
    return { start: null, end: null };
  }
  const rawStart = firstValue(query.start);
  const rawEnd = firstValue(query.end);
  if (rawStart === undefined && rawEnd === undefined) {
    return getDefaultWalletDateRange();
  }
  const start = rawStart === undefined ? null : parseLocalDate(rawStart);
  const end = rawEnd === undefined ? null : parseLocalDate(rawEnd);
  const earliest = getAllTimeStart();
  if (
    (rawStart !== undefined && start === null) ||
    (rawEnd !== undefined && end === null) ||
    (start !== null && end !== null && start > end) ||
    (end !== null && end < earliest)
  ) {
    return getDefaultWalletDateRange();
  }
  return { start: start !== null && start < earliest ? earliest : start, end };
};

export const serializeTransactionFilterQuery = (
  { filters, dateRange, sortOrder, pageSize }: TransactionFilterUrlState,
  config: TransactionFiltersConfig,
): TransactionFilterQuery => {
  const query: TransactionFilterQuery = {};
  const setList = (key: TransactionFilterQueryKey, values: readonly string[]) => {
    if (values.length > 0) {
      query[key] = values.join(ListSeparator);
    }
  };
  const selectedStatuses: readonly string[] = filters[config.statusField];

  if (config.showTransactionIdFilter) {
    setList('ids', filters.transactionIds);
  }
  if (config.showSourceFilter) {
    if (filters.source !== 'all') {
      query.source = filters.source;
    }
    if (hasSourceIds(filters.source)) {
      setList('sourceIds', filters.sourceIds);
    }
  }
  setList(
    'types',
    config.typeOptions.filter((option) => isTypeSelected(filters, option)).map(typeToken),
  );
  setList(
    'amount',
    config.amountOptions
      .filter((option) => filters.amountRangeKeys.includes(option.key))
      .map((option) => option.key),
  );
  setList(
    'status',
    config.statusOptions
      .filter((option) => selectedStatuses.includes(option.value))
      .map((option) => option.value),
  );
  if (dateRange.start === null && dateRange.end === null) {
    query.dates = AllDatesValue;
  } else if (!isDefaultDateRange(dateRange)) {
    if (dateRange.start !== null) {
      query.start = formatLocalDate(dateRange.start);
    }
    if (dateRange.end !== null) {
      query.end = formatLocalDate(dateRange.end);
    }
  }
  if (sortOrder !== DefaultSortOrder) {
    query.sort = sortOrder;
  }
  if (pageSize !== DefaultPageSize) {
    query.limit = String(pageSize);
  }
  return query;
};

/** Reads only the values the tab's filter config offers, so anything else in the URL is dropped. */
export const parseTransactionFilterQuery = (
  query: ParsedUrlQuery,
  config: TransactionFiltersConfig,
): TransactionFilterUrlState => {
  const rawSource = firstValue(query.source);
  const source = config.showSourceFilter
    ? (SourceValues.find((value) => value === rawSource) ?? 'all')
    : 'all';
  const typeTokens = new Set(parseTokens(query.types, ListSeparator));
  const selectedTypes = config.typeOptions.filter((option) => typeTokens.has(typeToken(option)));
  const amountKeys = new Set(parseTokens(query.amount, ListSeparator));
  const statusTokens = new Set(parseTokens(query.status, ListSeparator));
  const statuses = config.statusOptions
    .map((option) => option.value)
    .filter((value) => statusTokens.has(value));
  const rawSort = firstValue(query.sort);
  const rawLimit = firstValue(query.limit);

  return {
    filters: {
      ...EMPTY_WALLET_FILTER_STATE,
      transactionIds: config.showTransactionIdFilter ? parseIds(query.ids) : [],
      source,
      sourceIds: hasSourceIds(source) ? parseIds(query.sourceIds) : [],
      amountRangeKeys: config.amountOptions
        .map((option) => option.key)
        .filter((key) => amountKeys.has(key)),
      fiatStatuses:
        config.statusField === 'fiatStatuses'
          ? statuses.flatMap((value) => FiatStatusValues.find((status) => status === value) ?? [])
          : [],
      virtualStatuses:
        config.statusField === 'virtualStatuses'
          ? statuses.flatMap(
              (value) => VirtualStatusValues.find((status) => status === value) ?? [],
            )
          : [],
      fiatMovementTypes: selectedTypes.flatMap((option) =>
        option.field === 'fiatMovementTypes' ? [option.value] : [],
      ),
      virtualTransactionTypes: selectedTypes.flatMap((option) =>
        option.field === 'virtualTransactionTypes' ? [option.value] : [],
      ),
      virtualRefunds: selectedTypes.some(
        (option) => option.field === 'flag' && option.value === 'virtualRefunds',
      ),
    },
    dateRange: parseDateRange(query),
    sortOrder: TRANSACTION_SORT_ORDERS.find((order) => order === rawSort) ?? DefaultSortOrder,
    pageSize: PageSizes.find((size) => String(size) === rawLimit) ?? DefaultPageSize,
  };
};

const FilterQueryKeys: readonly string[] = TRANSACTION_FILTER_QUERY_KEYS;

export const withoutTransactionFilterQuery = (query: ParsedUrlQuery): ParsedUrlQuery =>
  Object.fromEntries(Object.entries(query).filter(([key]) => !FilterQueryKeys.includes(key)));

/** A comparable snapshot of only the filter params, ignoring every other param. */
export const transactionFilterQueryKey = (query: ParsedUrlQuery): string =>
  JSON.stringify(TRANSACTION_FILTER_QUERY_KEYS.map((key) => query[key] ?? null));
