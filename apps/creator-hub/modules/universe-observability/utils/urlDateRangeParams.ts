import type { NextRouter } from 'next/router';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  DEFAULT_DATE_RANGE_SELECTION,
  DateRangeSelectionSchema,
  DateRangePreset,
  type DateRangeSelection,
} from '../types/Filters';

export type QueryRecord = Record<string, string | string[] | undefined>;
export type QueryValue = string | string[];

export const RANGE_TYPE_QUERY_KEY = 'rangeType';
export const MIN_TIME_QUERY_KEY = 'minTime';
export const MAX_TIME_QUERY_KEY = 'maxTime';

export const DATE_RANGE_QUERY_KEYS = [
  RANGE_TYPE_QUERY_KEY,
  MIN_TIME_QUERY_KEY,
  MAX_TIME_QUERY_KEY,
] as const;

export const getQueryString = (query: QueryRecord, key: string): string | undefined => {
  const value = query[key];
  return Array.isArray(value) ? value[0] : value;
};

const toStringList = (value: string | string[] | undefined): string[] => {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
};

const areQueryValuesEqual = (current: string | string[] | undefined, next: QueryValue): boolean => {
  const currentValues = toStringList(current);
  const nextValues = toStringList(next);
  return (
    currentValues.length === nextValues.length &&
    currentValues.every((entry, index) => entry === nextValues[index])
  );
};

const parsePreset = (value: string | undefined): DateRangePreset | undefined =>
  value !== undefined && isValidEnumValue(DateRangePreset, value) ? value : undefined;

const parseDate = (value: string | undefined): Date | undefined => {
  if (value === undefined || value.trim() === '') {
    return undefined;
  }
  const milliseconds = Number(value);
  if (!Number.isFinite(milliseconds)) {
    return undefined;
  }
  const date = new Date(milliseconds);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const parseDateRange = (query: QueryRecord): DateRangeSelection => {
  const preset = parsePreset(getQueryString(query, RANGE_TYPE_QUERY_KEY));
  if (!preset || preset === DateRangePreset.Last1Day) {
    return DEFAULT_DATE_RANGE_SELECTION;
  }
  if (preset !== DateRangePreset.Custom) {
    return { preset };
  }

  const customStart = parseDate(getQueryString(query, MIN_TIME_QUERY_KEY));
  const customEnd = parseDate(getQueryString(query, MAX_TIME_QUERY_KEY));
  if (!customStart || !customEnd) {
    return DEFAULT_DATE_RANGE_SELECTION;
  }
  return {
    preset,
    customStart,
    customEnd,
  };
};

/** URL query → validated date range, falling back to the default when the URL is unusable. */
export const urlParamsToDateRange = (query: QueryRecord): DateRangeSelection => {
  const parseResult = DateRangeSelectionSchema.safeParse(parseDateRange(query));
  return parseResult.success ? parseResult.data : DEFAULT_DATE_RANGE_SELECTION;
};

/** Date range → URL query params; the default range is represented by their absence. */
export const dateRangeToQueryParams = (dateRange: DateRangeSelection): Record<string, string> => {
  if (dateRange.preset === DateRangePreset.Last1Day) {
    return {};
  }
  if (dateRange.preset !== DateRangePreset.Custom) {
    return { [RANGE_TYPE_QUERY_KEY]: dateRange.preset };
  }
  return {
    [RANGE_TYPE_QUERY_KEY]: dateRange.preset,
    [MIN_TIME_QUERY_KEY]: String(dateRange.customStart.getTime()),
    [MAX_TIME_QUERY_KEY]: String(dateRange.customEnd.getTime()),
  };
};

/**
 * Carries the date range to another page through a link, so the destination opens on the same
 * window the creator was already looking at.
 */
export const appendDateRangeToHref = (href: string, dateRange: DateRangeSelection): string => {
  const queryString = new URLSearchParams(dateRangeToQueryParams(dateRange)).toString();
  if (queryString === '') {
    return href;
  }
  return href.includes('?') ? `${href}&${queryString}` : `${href}?${queryString}`;
};

/** Rewrites only the query keys the caller owns, leaving the rest of the URL untouched. */
export const replaceManagedQueryParams = (
  router: Pick<NextRouter, 'query' | 'pathname' | 'replace'>,
  managedKeys: readonly string[],
  newParams: Record<string, QueryValue>,
): void => {
  const query = { ...router.query };
  let changed = false;

  managedKeys.forEach((key) => {
    if (key in newParams) {
      const nextValue = newParams[key];
      if (nextValue !== undefined && !areQueryValuesEqual(query[key], nextValue)) {
        query[key] = nextValue;
        changed = true;
      }
    } else if (key in query) {
      delete query[key];
      changed = true;
    }
  });

  if (changed) {
    void router.replace({ pathname: router.pathname, query }, undefined, { shallow: true });
  }
};

/** Applied date range → URL query (shallow replace). */
export const syncDateRangeToUrl = (
  router: Pick<NextRouter, 'query' | 'pathname' | 'replace'>,
  dateRange: DateRangeSelection,
): void => {
  replaceManagedQueryParams(
    router,
    DATE_RANGE_QUERY_KEYS,
    dateRangeToQueryParams(DateRangeSelectionSchema.parse(dateRange)),
  );
};
