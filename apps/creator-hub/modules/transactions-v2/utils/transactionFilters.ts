import {
  EMPTY_WALLET_FILTER_STATE,
  type TransactionSource,
  type WalletFilterState,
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

/** `left - right` without floating point, or null when either is malformed or `right` is larger. */
export const subtractDecimalMagnitudes = (left: string, right: string): string | null => {
  const leftParts = normalizedDecimalParts(left);
  const rightParts = normalizedDecimalParts(right);
  if (leftParts === null || rightParts === null) {
    return null;
  }

  const fractionLength = Math.max(leftParts[1].length, rightParts[1].length);
  const scaled = ([integer, fraction]: [string, string]) =>
    BigInt(integer + fraction.padEnd(fractionLength, '0'));
  const difference = scaled(leftParts) - scaled(rightParts);
  if (difference < 0n) {
    return null;
  }
  if (fractionLength === 0) {
    return difference.toString();
  }

  const digits = difference.toString().padStart(fractionLength + 1, '0');
  const integer = digits.slice(0, -fractionLength);
  const fraction = digits.slice(-fractionLength).replace(/0+$/, '');
  return fraction.length > 0 ? `${integer}.${fraction}` : integer;
};

export const hasActiveTransactionFilters = (filters: WalletFilterState): boolean =>
  filters.transactionIds.length > 0 ||
  filters.payoutStatus !== 'all' ||
  filters.payoutWalletTransactionIds.length > 0 ||
  filters.source !== 'all' ||
  filters.sourceIds.length > 0 ||
  filters.amountRangeKeys.length > 0 ||
  filters.fiatStatuses.length > 0 ||
  filters.virtualStatuses.length > 0 ||
  filters.fiatMovementTypes.length > 0 ||
  filters.earningsSources.length > 0 ||
  filters.virtualTransactionTypes.length > 0 ||
  filters.virtualRefunds;

/**
 * Selected types are OR'd, so a type with no queryable value only empties the list when it is the
 * sole type selected.
 */
export const virtualFiltersMatchNothing = (filters: WalletFilterState): boolean =>
  filters.virtualRefunds && filters.virtualTransactionTypes.length === 0;

/** Filters that find other transactions with the same counterparty, or null when it can't be searched. */
export const sameSourceFilters = (source: TransactionSource): WalletFilterState | null => {
  switch (source.kind) {
    case 'user':
      return source.id
        ? { ...EMPTY_WALLET_FILTER_STATE, source: 'users', sourceIds: [source.id] }
        : null;
    case 'group':
    case 'experience':
      return source.id
        ? { ...EMPTY_WALLET_FILTER_STATE, source: 'groups', sourceIds: [source.id] }
        : null;
    case 'platform':
      return { ...EMPTY_WALLET_FILTER_STATE, source: 'roblox' };
    case 'beneficiary':
    case 'unknown':
      return null;
  }
  return null;
};
