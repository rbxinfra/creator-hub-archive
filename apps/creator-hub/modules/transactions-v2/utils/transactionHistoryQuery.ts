import {
  EntityReferenceType,
  SortDirection,
  TransactionSortField,
  WalletPayoutStatus,
} from '@rbx/client-transaction-history-api/v1';
import type {
  AmountMagnitudeRange,
  EntityFilter,
  FiatTransactionQuery,
  TransactionSort,
  VirtualTransactionQuery,
  WalletPayoutFilter,
} from '@rbx/client-transaction-history-api/v1';
import type {
  AmountRange,
  TransactionDateRange,
  TransactionSortOrder,
  WalletFilterState,
} from '../types';
import { compareDecimalMagnitudes } from './transactionFilters';

const startOfNextDay = (date: Date): Date => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() + 1);
  return result;
};

const validatedDates = (
  dateRange: TransactionDateRange,
): Pick<NonNullable<FiatTransactionQuery['filter']>, 'startUtc' | 'endUtc'> => {
  const { start, end } = dateRange;
  if (
    (start !== null && Number.isNaN(start.getTime())) ||
    (end !== null && Number.isNaN(end.getTime()))
  ) {
    throw new TypeError('Transaction date ranges must contain valid dates');
  }
  const exclusiveEnd = end === null ? undefined : startOfNextDay(end);
  if (start !== null && exclusiveEnd !== undefined && start >= exclusiveEnd) {
    throw new RangeError('Transaction date range start must not be after its end');
  }
  return {
    ...(start === null ? {} : { startUtc: new Date(start) }),
    ...(exclusiveEnd === undefined ? {} : { endUtc: exclusiveEnd }),
  };
};

const sourceTypes = (source: WalletFilterState['source']): EntityReferenceType[] => {
  switch (source) {
    case 'users':
      return [EntityReferenceType.User];
    case 'groups':
      return [EntityReferenceType.Group, EntityReferenceType.Experience];
    case 'roblox':
      return [EntityReferenceType.System];
    case 'all':
      return [];
    default:
      return [];
  }
};

// THA requires a type on every source ID, so "All" matches each ID against every counterparty kind a row can have.
const AllSourceTypes: readonly EntityReferenceType[] = [
  EntityReferenceType.User,
  EntityReferenceType.Group,
  EntityReferenceType.System,
];

// Rows from the Roblox account (user ID 1) render as Roblox, so the Roblox filter has to match them too.
const RobloxUserSource: EntityFilter = { type: EntityReferenceType.User, id: '1' };

const serializeSources = (filters: WalletFilterState): EntityFilter[] | undefined => {
  const types = sourceTypes(filters.source);
  if (filters.sourceIds.length > 0) {
    const idTypes = types.length === 0 ? AllSourceTypes : types;
    return idTypes.flatMap((type) => filters.sourceIds.map((id) => ({ type, id })));
  }
  if (types.length === 0) {
    return undefined;
  }
  const sources: EntityFilter[] = types.map((type) => ({ type }));
  return filters.source === 'roblox' ? [...sources, RobloxUserSource] : sources;
};

const serializeRanges = (
  filters: WalletFilterState,
  ranges: readonly AmountRange[],
): AmountMagnitudeRange[] | undefined => {
  const selectedRanges = ranges.filter((range) => filters.amountRangeKeys.includes(range.key));
  selectedRanges.forEach((range) => {
    const boundsComparison =
      range.maximumInclusive === undefined
        ? 0
        : compareDecimalMagnitudes(range.minimumInclusive, range.maximumInclusive);
    if (
      compareDecimalMagnitudes(range.minimumInclusive, '0') === null ||
      boundsComparison === null ||
      boundsComparison > 0
    ) {
      throw new TypeError(`Invalid amount range: ${range.key}`);
    }
  });
  return selectedRanges.length === 0
    ? undefined
    : selectedRanges.map(({ minimumInclusive, maximumInclusive }) => ({
        minimumInclusive,
        ...(maximumInclusive === undefined ? {} : { maximumInclusive }),
      }));
};

const serializeWalletPayout = (filters: WalletFilterState): WalletPayoutFilter | undefined => {
  switch (filters.payoutStatus) {
    case 'paidToWallet':
      return {
        status: WalletPayoutStatus.Paid,
        ...(filters.payoutWalletTransactionIds.length === 0
          ? {}
          : { walletTransactionIds: filters.payoutWalletTransactionIds }),
      };
    case 'unpaid':
      return { status: WalletPayoutStatus.Awaiting };
    case 'all':
    default:
      return undefined;
  }
};

const serializeSort = (sortOrder: TransactionSortOrder): TransactionSort => ({
  field: sortOrder.startsWith('amount')
    ? TransactionSortField.Amount
    : TransactionSortField.DateIssued,
  direction: sortOrder.endsWith('asc') ? SortDirection.Asc : SortDirection.Desc,
});

const commonFilter = (
  filters: WalletFilterState,
  dateRange: TransactionDateRange,
  ranges: readonly AmountRange[],
) => {
  const sources = serializeSources(filters);
  const amountMagnitudeRanges = serializeRanges(filters, ranges);
  return {
    ...validatedDates(dateRange),
    ...(filters.transactionIds.length === 0 ? {} : { transactionIds: filters.transactionIds }),
    ...(sources === undefined ? {} : { sources }),
    ...(amountMagnitudeRanges === undefined ? {} : { amountMagnitudeRanges }),
  };
};

// THA rejects fiat continuations without an explicit endUtc, so an open-ended range pins "now" once per query.
export const buildFiatTransactionQuery = (
  filters: WalletFilterState,
  dateRange: TransactionDateRange,
  sortOrder: TransactionSortOrder,
  ranges: readonly AmountRange[],
  now: Date = new Date(),
): FiatTransactionQuery => ({
  filter: {
    endUtc: now,
    ...commonFilter(filters, dateRange, ranges),
    currency: 'USD',
    ...(filters.fiatStatuses.length === 0 ? {} : { statuses: filters.fiatStatuses }),
  },
  ...(filters.fiatMovementTypes.length === 0 ? {} : { movementTypes: filters.fiatMovementTypes }),
  ...(filters.earningsSources.length === 0 ? {} : { earningsSources: filters.earningsSources }),
  sort: serializeSort(sortOrder),
});

// THA rejects virtual exports without an explicit endUtc, so an open-ended range pins "now" once per query.
export const buildVirtualTransactionQuery = (
  filters: WalletFilterState,
  dateRange: TransactionDateRange,
  sortOrder: TransactionSortOrder,
  ranges: readonly AmountRange[],
  now: Date = new Date(),
): VirtualTransactionQuery => {
  const walletPayout = serializeWalletPayout(filters);
  return {
    filter: {
      endUtc: now,
      ...commonFilter(filters, dateRange, ranges),
      currency: 'Robux',
      ...(filters.virtualStatuses.length === 0 ? {} : { statuses: filters.virtualStatuses }),
      ...(walletPayout === undefined ? {} : { walletPayout }),
    },
    ...(filters.virtualTransactionTypes.length === 0
      ? {}
      : { virtualTransactionTypes: filters.virtualTransactionTypes }),
    sort: serializeSort(sortOrder),
  };
};
