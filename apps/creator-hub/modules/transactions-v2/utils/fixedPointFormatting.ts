import { Locale } from '@rbx/intl';
import type { TransactionAmount } from '../types';

const DecimalPattern = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

export const normalizeIntlLocale = (locale: Locale): Locale =>
  locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : locale;

const roundedMinorUnits = (magnitude: string, fractionDigits: number): bigint | null => {
  if (!DecimalPattern.test(magnitude)) {
    return null;
  }
  const [integer, fraction = ''] = magnitude.split('.');
  const kept = fraction.padEnd(fractionDigits, '0').slice(0, fractionDigits);
  const roundDigit = fraction[fractionDigits] ?? '0';
  const scale = 10n ** BigInt(fractionDigits);
  return BigInt(integer) * scale + BigInt(kept || '0') + (roundDigit >= '5' ? 1n : 0n);
};

export const formatFixedPointCurrencyMagnitude = (
  magnitude: string,
  currency: string,
  locale: Locale = Locale.English,
): string => {
  if (currency === 'Robux') {
    const wholeUnits = roundedMinorUnits(magnitude, 0);
    return wholeUnits === null ? magnitude : formatWholeNumber(wholeUnits, locale);
  }
  const fractionDigits = 2;
  const minorUnits = roundedMinorUnits(magnitude, fractionDigits);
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
