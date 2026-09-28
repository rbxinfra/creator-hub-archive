import type { WalletFilterState } from '../types';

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
