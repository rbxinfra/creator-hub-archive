import type {
  AmountRange,
  FiatTransaction,
  TransactionSourceKind,
  VirtualTransaction,
  WalletFilterState,
} from '../types';

const UnsignedDecimalPattern = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

const normalizedDecimalParts = (value: string): [string, string] | null => {
  if (!UnsignedDecimalPattern.test(value)) {
    return null;
  }
  const [integerPart, fractionPart = ''] = value.split('.');
  return [integerPart.replace(/^0+(?=\d)/, ''), fractionPart.replace(/0+$/, '')];
};

export const compareDecimalMagnitudes = (left: string, right: string): number | null => {
  const leftParts = normalizedDecimalParts(left);
  const rightParts = normalizedDecimalParts(right);
  if (leftParts === null || rightParts === null) {
    return null;
  }

  const [leftInteger, leftFraction] = leftParts;
  const [rightInteger, rightFraction] = rightParts;
  if (leftInteger.length !== rightInteger.length) {
    return leftInteger.length < rightInteger.length ? -1 : 1;
  }
  if (leftInteger !== rightInteger) {
    return leftInteger < rightInteger ? -1 : 1;
  }

  const fractionLength = Math.max(leftFraction.length, rightFraction.length);
  const normalizedLeftFraction = leftFraction.padEnd(fractionLength, '0');
  const normalizedRightFraction = rightFraction.padEnd(fractionLength, '0');
  if (normalizedLeftFraction === normalizedRightFraction) {
    return 0;
  }
  return normalizedLeftFraction < normalizedRightFraction ? -1 : 1;
};

const isInRange = (magnitude: string, range: AmountRange): boolean => {
  const minimumComparison = compareDecimalMagnitudes(magnitude, range.minimumInclusive);
  if (minimumComparison === null || minimumComparison < 0) {
    return false;
  }
  if (range.maximumInclusive === undefined) {
    return true;
  }
  const maximumComparison = compareDecimalMagnitudes(magnitude, range.maximumInclusive);
  return maximumComparison !== null && maximumComparison <= 0;
};

export const hasActiveTransactionFilters = (filters: WalletFilterState): boolean =>
  filters.transactionIds.length > 0 ||
  filters.source !== 'all' ||
  filters.sourceIds.length > 0 ||
  filters.amountRangeKeys.length > 0 ||
  filters.fiatStatuses.length > 0 ||
  filters.virtualStatuses.length > 0 ||
  filters.fiatMovementTypes.length > 0 ||
  filters.earningsSources.length > 0 ||
  filters.virtualTransactionTypes.length > 0;

const sourceKinds: Record<Exclude<WalletFilterState['source'], 'all'>, TransactionSourceKind[]> = {
  users: ['user'],
  groups: ['group', 'experience'],
  roblox: ['platform'],
};

const matchesCommonFilters = (
  transaction: FiatTransaction | VirtualTransaction,
  filters: WalletFilterState,
  ranges: readonly AmountRange[],
): boolean => {
  if (
    filters.transactionIds.length > 0 &&
    !filters.transactionIds.some((id) => transaction.id.toLowerCase().includes(id.toLowerCase()))
  ) {
    return false;
  }
  if (filters.source !== 'all' && !sourceKinds[filters.source].includes(transaction.source.kind)) {
    return false;
  }
  if (
    filters.sourceIds.length > 0 &&
    (transaction.source.id === undefined ||
      !filters.sourceIds.some((id) => id.toLowerCase() === transaction.source.id?.toLowerCase()))
  ) {
    return false;
  }

  const selectedRanges = ranges.filter((range) => filters.amountRangeKeys.includes(range.key));
  return (
    selectedRanges.length === 0 ||
    selectedRanges.some((range) => isInRange(transaction.amount.magnitude, range))
  );
};

export const applyFiatTransactionFilters = (
  transactions: readonly FiatTransaction[],
  filters: WalletFilterState,
  ranges: readonly AmountRange[],
): FiatTransaction[] =>
  transactions.filter(
    (transaction) =>
      matchesCommonFilters(transaction, filters, ranges) &&
      (filters.fiatStatuses.length === 0 || filters.fiatStatuses.includes(transaction.status)) &&
      (filters.fiatMovementTypes.length === 0 ||
        filters.fiatMovementTypes.includes(transaction.movementType)) &&
      (filters.earningsSources.length === 0 ||
        transaction.earningsSources.some((source) => filters.earningsSources.includes(source))),
  );

export const applyVirtualTransactionFilters = (
  transactions: readonly VirtualTransaction[],
  filters: WalletFilterState,
  ranges: readonly AmountRange[],
): VirtualTransaction[] =>
  transactions.filter(
    (transaction) =>
      matchesCommonFilters(transaction, filters, ranges) &&
      (filters.virtualStatuses.length === 0 ||
        filters.virtualStatuses.includes(transaction.status)) &&
      (filters.virtualTransactionTypes.length === 0 ||
        filters.virtualTransactionTypes.includes(transaction.type)),
  );
