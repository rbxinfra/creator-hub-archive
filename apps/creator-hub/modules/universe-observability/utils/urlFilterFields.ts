import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  SessionFilterNumericRangeSchema,
  type SessionFilterNumericRange,
} from '../types/filterSchemaHelpers';
import { getQueryString, type QueryRecord, type QueryValue } from './urlDateRangeParams';

const TRUE_QUERY_VALUE = 'true';
const FALSE_QUERY_VALUE = 'false';

export const getQueryStrings = (query: QueryRecord, key: string): string[] => {
  const value = query[key];
  if (value === undefined) {
    return [];
  }

  const values = Array.isArray(value) ? value : [value];
  return values.map((entry) => entry.trim()).filter((entry) => entry !== '');
};

export const toQueryValue = (values: readonly string[]): QueryValue =>
  values.length === 1 ? values[0] : [...values];

export const firstOnly = <TValue>(
  values: readonly TValue[] | undefined,
): readonly TValue[] | undefined => {
  const first = values?.[0];
  return first === undefined ? undefined : [first];
};

export const parseNonEmptyStrings = (values: readonly string[]): readonly string[] | undefined => {
  const parsed = values.filter((value) => value !== '');
  return parsed.length > 0 ? parsed : undefined;
};

export const parseIntegerIdStrings = (values: readonly string[]): readonly string[] | undefined => {
  const parsed = values.filter((value) => Number.isInteger(Number(value)));
  return parsed.length > 0 ? parsed : undefined;
};

export const parseIntegerNumbers = (values: readonly string[]): readonly number[] | undefined => {
  const parsed = values.flatMap((value) => {
    const parsedValue = Number(value);
    return Number.isInteger(parsedValue) ? [parsedValue] : [];
  });
  return parsed.length > 0 ? parsed : undefined;
};

export const parseEnumList = <TEnum extends string>(
  values: readonly string[],
  enumObject: { readonly [key: string]: TEnum },
): readonly TEnum[] | undefined => {
  const parsed = values.filter((value): value is TEnum => isValidEnumValue(enumObject, value));
  return parsed.length > 0 ? parsed : undefined;
};

export const parseFiniteNumber = (value: string | undefined): number | undefined => {
  if (value === undefined || value.trim() === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export const parsePositiveInteger = (value: string | undefined): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

export const readNumericRangeQuery = (
  query: QueryRecord,
  minQueryKey: string,
  maxQueryKey: string,
): SessionFilterNumericRange | undefined =>
  SessionFilterNumericRangeSchema.parse({
    min: parseFiniteNumber(getQueryString(query, minQueryKey)),
    max: parseFiniteNumber(getQueryString(query, maxQueryKey)),
  });

export const writeNumericRangeQuery = (
  queryParams: Record<string, QueryValue>,
  minQueryKey: string,
  maxQueryKey: string,
  range: SessionFilterNumericRange | undefined,
): void => {
  const compacted = SessionFilterNumericRangeSchema.parse(range);
  if (compacted === undefined) {
    return;
  }
  if (compacted.min !== undefined) {
    queryParams[minQueryKey] = String(compacted.min);
  }
  if (compacted.max !== undefined) {
    queryParams[maxQueryKey] = String(compacted.max);
  }
};

/** `undefined` when the param is absent or not `true`/`false`. */
export const readBooleanQuery = (query: QueryRecord, queryKey: string): boolean | undefined => {
  const value = getQueryString(query, queryKey);
  if (value === TRUE_QUERY_VALUE) {
    return true;
  }
  if (value === FALSE_QUERY_VALUE) {
    return false;
  }
  return undefined;
};

export const writeBooleanQuery = (
  queryParams: Record<string, QueryValue>,
  queryKey: string,
  value: boolean,
): void => {
  queryParams[queryKey] = value ? TRUE_QUERY_VALUE : FALSE_QUERY_VALUE;
};
