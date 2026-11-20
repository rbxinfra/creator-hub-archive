import {
  SessionFilterNumericRangeSchema,
  type SessionFilterNumericRange,
} from '../types/filterSchemaHelpers';

const GREATER_THAN_OR_EQUAL_SIGN = '\u2265';
const LESS_THAN_OR_EQUAL_SIGN = '\u2264';
const EN_DASH = '\u2013';

export const formatScalarChip = (
  fieldLabel: string,
  value: string | number | null | undefined,
): string | undefined => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  return `${fieldLabel}: ${value}`;
};

export const formatListChip = <T>(
  fieldLabel: string,
  values: readonly T[] | undefined,
  formatValues: (values: readonly T[]) => string,
): string | undefined => {
  if (values === undefined || values.length === 0) {
    return undefined;
  }
  return `${fieldLabel}: ${formatValues(values)}`;
};

const formatNumericRangeChipValue = (range: SessionFilterNumericRange): string => {
  const hasMin = range.min !== undefined;
  const hasMax = range.max !== undefined;
  if (hasMin && hasMax) {
    return `${range.min} ${EN_DASH} ${range.max}`;
  }
  if (hasMin) {
    return `${GREATER_THAN_OR_EQUAL_SIGN} ${range.min}`;
  }
  return `${LESS_THAN_OR_EQUAL_SIGN} ${range.max}`;
};

export const formatRangeChip = (
  fieldLabel: string,
  range: SessionFilterNumericRange | undefined,
): string | undefined => {
  const compacted = SessionFilterNumericRangeSchema.parse(range);
  if (compacted === undefined) {
    return undefined;
  }
  return `${fieldLabel}: ${formatNumericRangeChipValue(compacted)}`;
};
