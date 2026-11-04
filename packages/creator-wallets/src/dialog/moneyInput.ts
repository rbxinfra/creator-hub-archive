import type { Currency, MoneyAttos } from '../core/types';

const AttosScale = 18;
const DecimalPattern = /^(?:0|[1-9]\d*)(?:\.(\d+))?$/;

export interface ParsedTransferAmount {
  minorUnits: bigint;
  money: MoneyAttos;
}

const powerOfTen = (exponent: number): bigint => 10n ** BigInt(exponent);

export const moneyAttosToMinorUnits = (
  money: MoneyAttos | undefined,
  currencyScale: number,
): bigint | null => {
  if (
    !money ||
    !Number.isInteger(currencyScale) ||
    currencyScale < 0 ||
    currencyScale > AttosScale
  ) {
    return null;
  }

  const units = money.units ?? 0;
  if (!Number.isSafeInteger(units) || units < 0) {
    return null;
  }

  const attos = money.attos ?? 0;
  if (!Number.isFinite(attos) || attos < 0 || !Number.isInteger(attos)) {
    return null;
  }

  const attosPerMinorUnit = powerOfTen(AttosScale - currencyScale);
  const attosAsBigInt = BigInt(attos);
  if (attosAsBigInt % attosPerMinorUnit !== 0n) {
    return null;
  }

  return BigInt(units) * powerOfTen(currencyScale) + attosAsBigInt / attosPerMinorUnit;
};

export const minorUnitsToMoneyAttos = (
  minorUnits: bigint,
  currency: Currency,
  currencyScale: number,
): MoneyAttos | null => {
  if (
    minorUnits < 0n ||
    !Number.isInteger(currencyScale) ||
    currencyScale < 0 ||
    currencyScale > AttosScale
  ) {
    return null;
  }

  const minorUnitsPerUnit = powerOfTen(currencyScale);
  const units = minorUnits / minorUnitsPerUnit;
  if (units > BigInt(Number.MAX_SAFE_INTEGER)) {
    return null;
  }

  const fractionalMinorUnits = minorUnits % minorUnitsPerUnit;
  return {
    currency,
    units: Number(units),
    attos: Number(fractionalMinorUnits * powerOfTen(AttosScale - currencyScale)),
  };
};

/**
 * Parses an ungrouped decimal using `.` as the only decimal separator.
 * Signs, whitespace, exponent notation, grouping and excess scale fail closed.
 */
export const parseTransferAmount = (
  input: string,
  currency: Currency,
  currencyScale: number,
): ParsedTransferAmount | null => {
  if (!Number.isInteger(currencyScale) || currencyScale < 0 || currencyScale > AttosScale) {
    return null;
  }

  const match = DecimalPattern.exec(input);
  if (!match) {
    return null;
  }

  const [whole = '0'] = input.split('.');
  const fraction = match[1] ?? '';
  if (fraction.length > currencyScale) {
    return null;
  }

  const minorUnits =
    BigInt(whole) * powerOfTen(currencyScale) + BigInt(fraction.padEnd(currencyScale, '0') || '0');
  if (minorUnits <= 0n) {
    return null;
  }

  const money = minorUnitsToMoneyAttos(minorUnits, currency, currencyScale);
  return money ? { minorUnits, money } : null;
};
