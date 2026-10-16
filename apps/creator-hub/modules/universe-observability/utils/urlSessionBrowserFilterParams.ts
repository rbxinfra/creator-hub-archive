import type { NextRouter } from 'next/router';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { getQueryForDimension } from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsPageControlBar/filterUtils';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { ClientSessionExitReason } from '../types/ClientSessionExitReason';
import {
  DEFAULT_HAS_SESSION_LOG,
  DateRangePreset,
  DateRangeSelectionSchema,
  SessionFilterFormSchema,
  SessionFilterNumericRangeSchema,
  type DateRangeSelection,
  type SessionFilterFormValues,
  type SessionFilterNumericRange,
  type SessionFilters,
} from '../types/Filters';
import { OperatingSystem } from '../types/OperatingSystem';
import { Platform } from '../types/Platform';
import {
  DATE_RANGE_QUERY_KEYS,
  dateRangeToQueryParams,
  getQueryString,
  replaceManagedQueryParams,
  toStringList,
  urlParamsToDateRange,
  type QueryRecord,
  type QueryValue,
} from './urlDateRangeParams';

const PLACE_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.Place);
const PLACE_VERSION_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.PlaceVersion);
const FUNNEL_NAME_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.FunnelName);
const FUNNEL_STEP_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.FunnelStep);
const CUSTOM_EVENT_NAME_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.CustomEventName);
const PLATFORM_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.Platform);
const OPERATING_SYSTEM_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.OperatingSystem);
const HAS_PLAYER_SUPPORT_REQUEST_QUERY_KEY = 'filter_HasPlayerSupportRequest';
export const HAS_SESSION_LOG_QUERY_KEY = 'filter_HasSessionLog';
const DEVICE_RAM_MIN_QUERY_KEY = 'filter_DeviceRamMin';
const DEVICE_RAM_MAX_QUERY_KEY = 'filter_DeviceRamMax';
const DURATION_MIN_QUERY_KEY = 'filter_DurationMin';
const DURATION_MAX_QUERY_KEY = 'filter_DurationMax';
const MIN_FPS_MIN_QUERY_KEY = 'filter_MinFpsMin';
const MIN_FPS_MAX_QUERY_KEY = 'filter_MinFpsMax';
const USED_MEMORY_MIN_QUERY_KEY = 'filter_UsedMemoryMin';
const USED_MEMORY_MAX_QUERY_KEY = 'filter_UsedMemoryMax';
const EXIT_REASON_QUERY_KEY = 'filter_ExitReason';
const TRUE_QUERY_VALUE = 'true';
const FALSE_QUERY_VALUE = 'false';
const SESSION_IDS_QUERY_KEY = 'sessionIds';

/** Comma-separated `sessionIds` query value, with empty segments removed. */
export const parseSessionIdsQueryParam = (value: string | string[] | undefined): string[] =>
  toStringList(value)
    .flatMap((entry) => entry.split(','))
    .map((sessionId) => sessionId.trim())
    .filter((sessionId) => sessionId !== '');

export const getSessionIdsFromQuery = (query: QueryRecord): string[] =>
  parseSessionIdsQueryParam(query[SESSION_IDS_QUERY_KEY]);

type UrlListField<TValue> = {
  readonly kind: 'list';
  readonly formKey: keyof SessionFilterFormValues;
  readonly queryKey: string;
  readonly parse: (values: readonly string[]) => readonly TValue[] | undefined;
  readonly requiresPlaceIds?: boolean;
};

type UrlStringField = {
  readonly kind: 'string';
  readonly formKey: 'funnelName';
  readonly queryKey: string;
};

type UrlNumberField = {
  readonly kind: 'number';
  readonly formKey: 'largestStep';
  readonly queryKey: string;
  readonly requiresFunnelName?: boolean;
};

type UrlBooleanField = {
  readonly kind: 'boolean';
  readonly formKey: keyof Pick<
    SessionFilterFormValues,
    'hasPlayerSupportRequest' | 'hasSessionLog'
  >;
  readonly queryKey: string;
  /** Value used when the param is absent; only non-default values are written back. */
  readonly defaultValue: boolean | undefined;
};

type UrlRangeField = {
  readonly kind: 'range';
  readonly formKey: keyof Pick<
    SessionFilterFormValues,
    'clientDeviceRamMegabytes' | 'durationMinutes' | 'minFps' | 'clientUsedMemoryMegabytes'
  >;
  readonly minQueryKey: string;
  readonly maxQueryKey: string;
};

type UrlFilterField =
  | UrlListField<string>
  | UrlListField<number>
  | UrlStringField
  | UrlNumberField
  | UrlBooleanField
  | UrlRangeField;

const firstOnly = <TValue>(
  values: readonly TValue[] | undefined,
): readonly TValue[] | undefined => {
  const first = values?.[0];
  return first === undefined ? undefined : [first];
};

const getQueryStrings = (query: QueryRecord, key: string): string[] => {
  const value = query[key];
  if (value === undefined) {
    return [];
  }

  const values = Array.isArray(value) ? value : [value];
  return values.map((entry) => entry.trim()).filter((entry) => entry !== '');
};

const toQueryValue = (values: readonly string[]): QueryValue =>
  values.length === 1 ? values[0] : [...values];

const parseNonEmptyStrings = (values: readonly string[]): readonly string[] | undefined => {
  const parsed = values.filter((value) => value !== '');
  return parsed.length > 0 ? parsed : undefined;
};

const parseIntegerIdStrings = (values: readonly string[]): readonly string[] | undefined => {
  const parsed = values.filter((value) => Number.isInteger(Number(value)));
  return parsed.length > 0 ? parsed : undefined;
};

const parseIntegerNumbers = (values: readonly string[]): readonly number[] | undefined => {
  const parsed = values.flatMap((value) => {
    const parsedValue = Number(value);
    return Number.isInteger(parsedValue) ? [parsedValue] : [];
  });
  return parsed.length > 0 ? parsed : undefined;
};

const parseEnumList = <TEnum extends string>(
  values: readonly string[],
  enumObject: { readonly [key: string]: TEnum },
): readonly TEnum[] | undefined => {
  const parsed = values.filter((value): value is TEnum => isValidEnumValue(enumObject, value));
  return parsed.length > 0 ? parsed : undefined;
};

const parseFiniteNumber = (value: string | undefined): number | undefined => {
  if (value === undefined || value.trim() === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const parseNumericRangeFromQuery = (
  query: QueryRecord,
  minQueryKey: string,
  maxQueryKey: string,
): SessionFilterNumericRange | undefined =>
  SessionFilterNumericRangeSchema.parse({
    min: parseFiniteNumber(getQueryString(query, minQueryKey)),
    max: parseFiniteNumber(getQueryString(query, maxQueryKey)),
  });

const SESSION_BROWSER_URL_FILTER_FIELDS: readonly UrlFilterField[] = [
  {
    kind: 'list',
    formKey: 'placeIds',
    queryKey: PLACE_QUERY_KEY,
    parse: (values) => firstOnly(parseIntegerIdStrings(values)),
  },
  {
    kind: 'list',
    formKey: 'placeVersions',
    queryKey: PLACE_VERSION_QUERY_KEY,
    parse: (values) => firstOnly(parseIntegerNumbers(values)),
    requiresPlaceIds: true,
  },
  {
    kind: 'string',
    formKey: 'funnelName',
    queryKey: FUNNEL_NAME_QUERY_KEY,
  },
  {
    kind: 'number',
    formKey: 'largestStep',
    queryKey: FUNNEL_STEP_QUERY_KEY,
    requiresFunnelName: true,
  },
  {
    kind: 'list',
    formKey: 'customEventNames',
    queryKey: CUSTOM_EVENT_NAME_QUERY_KEY,
    parse: parseNonEmptyStrings,
  },
  {
    kind: 'list',
    formKey: 'platforms',
    queryKey: PLATFORM_QUERY_KEY,
    parse: (values) => parseEnumList(values, Platform),
  },
  {
    kind: 'list',
    formKey: 'operatingSystems',
    queryKey: OPERATING_SYSTEM_QUERY_KEY,
    parse: (values) => parseEnumList(values, OperatingSystem),
  },
  {
    kind: 'boolean',
    formKey: 'hasPlayerSupportRequest',
    queryKey: HAS_PLAYER_SUPPORT_REQUEST_QUERY_KEY,
    defaultValue: undefined,
  },
  {
    kind: 'boolean',
    formKey: 'hasSessionLog',
    queryKey: HAS_SESSION_LOG_QUERY_KEY,
    defaultValue: DEFAULT_HAS_SESSION_LOG,
  },
  {
    kind: 'range',
    formKey: 'clientDeviceRamMegabytes',
    minQueryKey: DEVICE_RAM_MIN_QUERY_KEY,
    maxQueryKey: DEVICE_RAM_MAX_QUERY_KEY,
  },
  {
    kind: 'range',
    formKey: 'durationMinutes',
    minQueryKey: DURATION_MIN_QUERY_KEY,
    maxQueryKey: DURATION_MAX_QUERY_KEY,
  },
  {
    kind: 'range',
    formKey: 'minFps',
    minQueryKey: MIN_FPS_MIN_QUERY_KEY,
    maxQueryKey: MIN_FPS_MAX_QUERY_KEY,
  },
  {
    kind: 'range',
    formKey: 'clientUsedMemoryMegabytes',
    minQueryKey: USED_MEMORY_MIN_QUERY_KEY,
    maxQueryKey: USED_MEMORY_MAX_QUERY_KEY,
  },
  {
    kind: 'list',
    formKey: 'exitReasons',
    queryKey: EXIT_REASON_QUERY_KEY,
    parse: (values) => parseEnumList(values, ClientSessionExitReason),
  },
];

const DRAWER_QUERY_KEYS = SESSION_BROWSER_URL_FILTER_FIELDS.flatMap((field) => {
  if (field.kind === 'range') {
    return [field.minQueryKey, field.maxQueryKey];
  }
  return [field.queryKey];
});
const MANAGED_QUERY_KEYS = [...DATE_RANGE_QUERY_KEYS, ...DRAWER_QUERY_KEYS, SESSION_IDS_QUERY_KEY];

const parseListField = (
  field: UrlListField<string> | UrlListField<number>,
  query: QueryRecord,
  hasPlaceIds: boolean,
): Partial<SessionFilterFormValues> => {
  if (field.requiresPlaceIds && !hasPlaceIds) {
    return {};
  }
  const parsed = field.parse(getQueryStrings(query, field.queryKey));
  return parsed === undefined ? {} : { [field.formKey]: parsed };
};

const parseBooleanField = (
  field: UrlBooleanField,
  query: QueryRecord,
): Partial<SessionFilterFormValues> => {
  const value = getQueryString(query, field.queryKey);
  if (value === TRUE_QUERY_VALUE || value === FALSE_QUERY_VALUE) {
    return { [field.formKey]: value === TRUE_QUERY_VALUE };
  }
  return field.defaultValue === undefined ? {} : { [field.formKey]: field.defaultValue };
};

const parseRangeField = (
  field: UrlRangeField,
  query: QueryRecord,
): Partial<SessionFilterFormValues> => {
  const range = parseNumericRangeFromQuery(query, field.minQueryKey, field.maxQueryKey);
  return range === undefined ? {} : { [field.formKey]: range };
};

const parseStringField = (
  field: UrlStringField,
  query: QueryRecord,
): Partial<SessionFilterFormValues> => {
  const [value] = getQueryStrings(query, field.queryKey);
  return value === undefined ? {} : { [field.formKey]: value };
};

const parsePositiveInteger = (value: string | undefined): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

const parseNumberField = (
  field: UrlNumberField,
  query: QueryRecord,
  hasFunnelName: boolean,
): Partial<SessionFilterFormValues> => {
  if (field.requiresFunnelName && !hasFunnelName) {
    return {};
  }
  const parsed = parsePositiveInteger(getQueryStrings(query, field.queryKey)[0]);
  return parsed === undefined ? {} : { [field.formKey]: parsed };
};

const parseField = (
  field: UrlFilterField,
  query: QueryRecord,
  hasPlaceIds: boolean,
  hasFunnelName: boolean,
): Partial<SessionFilterFormValues> => {
  if (field.kind === 'list') {
    return parseListField(field, query, hasPlaceIds);
  }
  if (field.kind === 'string') {
    return parseStringField(field, query);
  }
  if (field.kind === 'number') {
    return parseNumberField(field, query, hasFunnelName);
  }
  if (field.kind === 'boolean') {
    return parseBooleanField(field, query);
  }
  return parseRangeField(field, query);
};

const parseDrawerFilters = (query: QueryRecord): SessionFilters => {
  const hasPlaceIds = parseIntegerIdStrings(getQueryStrings(query, PLACE_QUERY_KEY)) !== undefined;
  const hasFunnelName = getQueryStrings(query, FUNNEL_NAME_QUERY_KEY).length > 0;
  const parsed: SessionFilterFormValues = {};

  SESSION_BROWSER_URL_FILTER_FIELDS.forEach((field) => {
    Object.assign(parsed, parseField(field, query, hasPlaceIds, hasFunnelName));
  });

  return SessionFilterFormSchema.parse(parsed);
};

const writeListField = (
  field: UrlListField<string> | UrlListField<number>,
  filters: SessionFilters,
  queryParams: Record<string, QueryValue>,
  hasPlaceIds: boolean,
): void => {
  if (field.requiresPlaceIds && !hasPlaceIds) {
    return;
  }
  const value = filters[field.formKey];
  if (!Array.isArray(value) || value.length === 0) {
    return;
  }
  queryParams[field.queryKey] = toQueryValue(value.map(String));
};

const writeStringField = (
  field: UrlStringField,
  filters: SessionFilters,
  queryParams: Record<string, QueryValue>,
): void => {
  const value = filters[field.formKey];
  if (value === undefined || value === '') {
    return;
  }
  queryParams[field.queryKey] = value;
};

const writeNumberField = (
  field: UrlNumberField,
  filters: SessionFilters,
  queryParams: Record<string, QueryValue>,
  hasFunnelName: boolean,
): void => {
  if (field.requiresFunnelName && !hasFunnelName) {
    return;
  }
  const value = filters[field.formKey];
  if (value === undefined) {
    return;
  }
  queryParams[field.queryKey] = String(value);
};

const writeBooleanField = (
  field: UrlBooleanField,
  filters: SessionFilters,
  queryParams: Record<string, QueryValue>,
  writeDefault = false,
): void => {
  const value = filters[field.formKey] ?? field.defaultValue;
  if (value === undefined || (!writeDefault && value === field.defaultValue)) {
    return;
  }
  queryParams[field.queryKey] = value ? TRUE_QUERY_VALUE : FALSE_QUERY_VALUE;
};

const writeRangeField = (
  field: UrlRangeField,
  filters: SessionFilters,
  queryParams: Record<string, QueryValue>,
): void => {
  const range = SessionFilterNumericRangeSchema.parse(filters[field.formKey]);
  if (range === undefined) {
    return;
  }
  if (range.min !== undefined) {
    queryParams[field.minQueryKey] = String(range.min);
  }
  if (range.max !== undefined) {
    queryParams[field.maxQueryKey] = String(range.max);
  }
};

const drawerFiltersToQueryParams = (
  filters: SessionFilters,
  writeDefaultHasSessionLog = false,
): Record<string, QueryValue> => {
  const queryParams: Record<string, QueryValue> = {};
  const hasPlaceIds = filters.placeIds !== undefined && filters.placeIds.length > 0;
  const hasFunnelName = filters.funnelName !== undefined && filters.funnelName !== '';

  SESSION_BROWSER_URL_FILTER_FIELDS.forEach((field) => {
    if (field.kind === 'list') {
      writeListField(field, filters, queryParams, hasPlaceIds);
      return;
    }
    if (field.kind === 'string') {
      writeStringField(field, filters, queryParams);
      return;
    }
    if (field.kind === 'number') {
      writeNumberField(field, filters, queryParams, hasFunnelName);
      return;
    }
    if (field.kind === 'boolean') {
      writeBooleanField(
        field,
        filters,
        queryParams,
        writeDefaultHasSessionLog && field.formKey === 'hasSessionLog',
      );
      return;
    }
    writeRangeField(field, filters, queryParams);
  });

  return queryParams;
};

const sessionBrowserFiltersToQueryParams = (
  dateRange: DateRangeSelection,
  sessionFilters: SessionFilters,
): Record<string, QueryValue> => {
  const parsedRange = DateRangeSelectionSchema.parse(dateRange);
  const parsedFilters = SessionFilterFormSchema.parse(sessionFilters);
  const sessionIds = parsedFilters.sessionIds ?? [];
  const hasSessionIdList = sessionIds.length > 0;
  // Last day is normally the absent default. An ID list's absent range means All, so Last day has
  // to be written or choosing it leaves the URL on All.
  const dateParams: Record<string, QueryValue> =
    hasSessionIdList && parsedRange.preset === DateRangePreset.Last1Day
      ? { rangeType: parsedRange.preset }
      : dateRangeToQueryParams(parsedRange);

  return {
    ...dateParams,
    ...drawerFiltersToQueryParams(parsedFilters, hasSessionIdList),
    ...(hasSessionIdList ? { [SESSION_IDS_QUERY_KEY]: sessionIds.join(',') } : {}),
  };
};

export type SessionBrowserUrlFilters = SessionFilters & {
  readonly dateRange: DateRangeSelection;
};

/**
 * URL query → validated date range and applied session filters.
 *
 * An ID list defaults to every retained session: no time window, and no has-session-log
 * restriction. `false` opts out of that restriction; the request omits the field rather than
 * asking for sessions that have no log.
 */
export const urlParamsToSessionBrowserFilters = (query: QueryRecord): SessionBrowserUrlFilters => {
  const sessionIds = getSessionIdsFromQuery(query);
  const hasSessionIdList = sessionIds.length > 0;
  const hasExplicitDateRange = DATE_RANGE_QUERY_KEYS.some((key) => query[key] !== undefined);
  const dateRange: DateRangeSelection =
    hasSessionIdList && !hasExplicitDateRange
      ? { preset: DateRangePreset.All }
      : urlParamsToDateRange(query);
  const drawerFilters = parseDrawerFilters(query);
  const filters: SessionFilters =
    hasSessionIdList && query[HAS_SESSION_LOG_QUERY_KEY] === undefined
      ? { ...drawerFilters, hasSessionLog: false, sessionIds }
      : { ...drawerFilters, ...(hasSessionIdList ? { sessionIds } : {}) };

  return { dateRange, ...filters };
};

/**
 * Whether the URL query sets any session browser filter, the date range and `sessionIds` included.
 *
 * Tells a return through a link that dropped the filters (bare URL) apart from one that kept them,
 * like Back. Saved filters are only restored into the bare one; filters in the URL always win.
 * `sessionIds` counts so a saved visit does not add a time window the link did not set.
 */
export const hasSessionBrowserFilterParams = (query: QueryRecord): boolean =>
  getSessionIdsFromQuery(query).length > 0 ||
  MANAGED_QUERY_KEYS.some((key) => query[key] !== undefined);

/** Applied date range and session filters → URL query (shallow replace). */
export const syncSessionBrowserFiltersToUrl = (
  router: Pick<NextRouter, 'query' | 'pathname' | 'replace'>,
  dateRange: DateRangeSelection,
  sessionFilters: SessionFilters,
): void => {
  replaceManagedQueryParams(
    router,
    MANAGED_QUERY_KEYS,
    sessionBrowserFiltersToQueryParams(dateRange, sessionFilters),
  );
};

/**
 * Applied date range and session filters → query string; the default filters serialize to `''`.
 *
 * This is the form the browser saves its filters in while a creator looks at a session. It's
 * written exactly the way the URL is, so restoring the filters later is the same as reading them
 * from the URL.
 */
export const sessionBrowserFiltersToSearch = (
  dateRange: DateRangeSelection,
  sessionFilters: SessionFilters,
): string => {
  const searchParams = new URLSearchParams();
  Object.entries(sessionBrowserFiltersToQueryParams(dateRange, sessionFilters)).forEach(
    ([key, value]) => {
      toStringList(value).forEach((entry) => {
        searchParams.append(key, entry);
      });
    },
  );
  return searchParams.toString();
};

/**
 * Query string → validated date range and session filters, dropping anything the browser can't read.
 *
 * Reads back filters saved by `sessionBrowserFiltersToSearch`. They go through the same validation
 * as the URL because they can outlive a deploy: a filter removed or renamed in between is dropped
 * instead of being sent to the API.
 */
export const searchToSessionBrowserFilters = (search: string) => {
  const searchParams = new URLSearchParams(search);
  return urlParamsToSessionBrowserFilters(
    Object.fromEntries(
      [...new Set(searchParams.keys())].map((key) => [key, searchParams.getAll(key)]),
    ),
  );
};
