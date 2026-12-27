import { Locale } from '@rbx/intl';
import type { TransactionAmount } from '../types';

const DecimalPattern = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

/**
 * How sub-minor-unit digits become a displayed amount.
 *
 * `halfUp` is right for a standalone amount. `down` (truncate) is right for a
 * component of a summary that must add up: the payer only ever pays whole minor
 * units, so the dropped sub-unit digit is real money that went somewhere else.
 */
export type RoundingMode = 'halfUp' | 'down';

/** Digits of the currency minor unit the transaction APIs report amounts in. */
export const CurrencyFractionDigits = 2;

export const normalizeIntlLocale = (locale: Locale): Locale =>
  locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : locale;

const roundedMinorUnits = (
  magnitude: string,
  fractionDigits: number,
  rounding: RoundingMode,
): bigint | null => {
  if (!DecimalPattern.test(magnitude)) {
    return null;
  }
  const [integer, fraction = ''] = magnitude.split('.');
  const kept = fraction.padEnd(fractionDigits, '0').slice(0, fractionDigits);
  const roundDigit = fraction[fractionDigits] ?? '0';
  const scale = 10n ** BigInt(fractionDigits);
  const roundsUp = rounding === 'halfUp' && roundDigit >= '5';
  return BigInt(integer) * scale + BigInt(kept || '0') + (roundsUp ? 1n : 0n);
};

/**
 * Formats an unsigned fixed-point magnitude as money, without going through Number.
 *
 * `rounding` defaults to half-up so a lone amount reads the way people expect; pass
 * `down` for a row that participates in a summary that has to foot.
 */
export const formatFixedPointCurrencyMagnitude = (
  magnitude: string,
  currency: string,
  locale: Locale = Locale.English,
  fractionDigits = CurrencyFractionDigits,
  rounding: RoundingMode = 'halfUp',
): string => {
  if (currency === 'Robux') {
    const wholeUnits = roundedMinorUnits(magnitude, 0, rounding);
    return wholeUnits === null ? magnitude : formatWholeNumber(wholeUnits, locale);
  }
  const minorUnits = roundedMinorUnits(magnitude, fractionDigits, rounding);
  if (minorUnits === null) {
    return magnitude;
  }
  const scale = 10n ** BigInt(fractionDigits);
  const integer = minorUnits / scale;
  const normalizedLocale = normalizeIntlLocale(locale);
  const integerLabel = new Intl.NumberFormat(normalizedLocale, {
    maximumFractionDigits: 0,
  }).format(integer);
  const fractionLabel = new Intl.NumberFormat(normalizedLocale, {
    useGrouping: false,
    minimumIntegerDigits: fractionDigits,
    maximumFractionDigits: 0,
  }).format(minorUnits % scale);
  const template = new Intl.NumberFormat(normalizedLocale, {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).formatToParts(0.01);
  const value = template
    .filter(({ type }) => type !== 'minusSign' && type !== 'plusSign')
    .map((part) => {
      if (part.type === 'integer') {
        return integerLabel;
      }
      if (part.type === 'fraction') {
        return fractionLabel;
      }
      return part.value;
    })
    .join('');
  return value;
};

export const formatFixedPointCurrency = (
  amount: TransactionAmount,
  locale: Locale = Locale.English,
): string => {
  const sign = amount.direction === 'credit' ? '+' : '\u2212';
  const value = formatFixedPointCurrencyMagnitude(amount.magnitude, amount.currency, locale);
  return DecimalPattern.test(amount.magnitude) ? `${sign} ${value}` : value;
};

export const formatWholeNumber = (
  value: number | bigint,
  locale: Locale = Locale.English,
): string =>
  new Intl.NumberFormat(normalizeIntlLocale(locale), { maximumFractionDigits: 0 }).format(value);

export const formatFixedPointWholeNumber = (
  magnitude: string,
  locale: Locale = Locale.English,
): string => {
  if (!/^(?:0|[1-9]\d*)$/.test(magnitude)) {
    return magnitude;
  }
  return formatWholeNumber(BigInt(magnitude), locale);
};
