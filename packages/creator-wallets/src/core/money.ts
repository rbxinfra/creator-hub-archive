import type { Currency, MoneyAttos } from './types';

const ATTOS_PER_UNIT = 1_000_000_000_000_000_000;
const MINOR_UNITS_PER_UNIT = 100;

export function moneyAttosToNumber(money?: MoneyAttos): number | null {
  if (!money || (money.units === undefined && money.attos === undefined)) {
    return null;
  }
  return (money.units ?? 0) + (money.attos ?? 0) / ATTOS_PER_UNIT;
}

export function numberToMoneyAttos(amount: number, currency: Currency): MoneyAttos {
  if (!Number.isFinite(amount)) {
    throw new TypeError('Creator Wallet amount must be finite');
  }
  const minorUnits = Math.round(amount * MINOR_UNITS_PER_UNIT);
  const units = Math.trunc(minorUnits / MINOR_UNITS_PER_UNIT);
  const remainingMinorUnits = minorUnits % MINOR_UNITS_PER_UNIT;
  return {
    currency,
    units,
    attos: remainingMinorUnits * (ATTOS_PER_UNIT / MINOR_UNITS_PER_UNIT),
  };
}
