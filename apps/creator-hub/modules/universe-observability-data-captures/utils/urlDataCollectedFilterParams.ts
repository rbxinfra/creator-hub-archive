import type { NextRouter } from 'next/router';
import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import { getQueryForDimension } from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsPageControlBar/filterUtils';
import {
  DateRangePreset,
  DateRangeSelectionSchema,
  type DateRangeSelection,
} from '@modules/universe-observability/types/Filters';
import { OperatingSystem } from '@modules/universe-observability/types/OperatingSystem';
import { Platform } from '@modules/universe-observability/types/Platform';
import {
  DATE_RANGE_QUERY_KEYS,
  dateRangeToQueryParams,
  replaceManagedQueryParams,
  urlParamsToDateRange,
  type QueryRecord,
  type QueryValue,
} from '@modules/universe-observability/utils/urlDateRangeParams';
import {
  firstOnly,
  getQueryStrings,
  parseEnumList,
  parseIntegerIdStrings,
  parseIntegerNumbers,
  parseNonEmptyStrings,
  readBooleanQuery,
  readNumericRangeQuery,
  toQueryValue,
  writeBooleanQuery,
  writeNumericRangeQuery,
} from '@modules/universe-observability/utils/urlFilterFields';
import { CaptureServerType } from '../types/dataCapture';
import {
  DataCollectedFilterFormSchema,
  dataCollectedFiltersToFormValues,
  isSupportedCaptureDateRange,
  type DataCollectedFilters,
} from '../types/dataCaptureFilters';
import { DataCaptureSurface } from '../types/dataCaptureRequestFormValues';

const SURFACE_QUERY_KEY = 'surface';
const REQUEST_KEY_QUERY_KEY = 'key';
const PLACE_QUERY_KEY = 'filter_Place';
const PLACE_VERSION_QUERY_KEY = 'filter_PlaceVersion';
const PLATFORM_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.Platform);
const OPERATING_SYSTEM_QUERY_KEY = getQueryForDimension(RAQIV2Dimension.OperatingSystem);
const MEMORY_CAPACITY_MIN_QUERY_KEY = 'filter_MemoryCapacityMin';
const MEMORY_CAPACITY_MAX_QUERY_KEY = 'filter_MemoryCapacityMax';
const SESSION_DURATION_MIN_QUERY_KEY = 'filter_SessionDurationMin';
const SESSION_DURATION_MAX_QUERY_KEY = 'filter_SessionDurationMax';
const AGG_FPS_MIN_QUERY_KEY = 'filter_AggFpsMin';
const AGG_FPS_MAX_QUERY_KEY = 'filter_AggFpsMax';
const MEMORY_USAGE_MIN_QUERY_KEY = 'filter_MemoryUsageMin';
const MEMORY_USAGE_MAX_QUERY_KEY = 'filter_MemoryUsageMax';
const UPTIME_MIN_QUERY_KEY = 'filter_UptimeMin';
const UPTIME_MAX_QUERY_KEY = 'filter_UptimeMax';
const HIGH_MEMORY_QUERY_KEY = 'filter_HighMemory';
const ENGINE_VERSION_QUERY_KEY = 'filter_EngineVersion';
const SERVER_TYPE_QUERY_KEY = 'filter_ServerType';

const FILTER_QUERY_KEYS = [
  PLACE_QUERY_KEY,
  PLACE_VERSION_QUERY_KEY,
  PLATFORM_QUERY_KEY,
  OPERATING_SYSTEM_QUERY_KEY,
  MEMORY_CAPACITY_MIN_QUERY_KEY,
  MEMORY_CAPACITY_MAX_QUERY_KEY,
  SESSION_DURATION_MIN_QUERY_KEY,
  SESSION_DURATION_MAX_QUERY_KEY,
  AGG_FPS_MIN_QUERY_KEY,
  AGG_FPS_MAX_QUERY_KEY,
  MEMORY_USAGE_MIN_QUERY_KEY,
  MEMORY_USAGE_MAX_QUERY_KEY,
  UPTIME_MIN_QUERY_KEY,
  UPTIME_MAX_QUERY_KEY,
  HIGH_MEMORY_QUERY_KEY,
  ENGINE_VERSION_QUERY_KEY,
  SERVER_TYPE_QUERY_KEY,
] as const;

export const DATA_COLLECTED_MANAGED_QUERY_KEYS = [
  ...DATE_RANGE_QUERY_KEYS,
  ...FILTER_QUERY_KEYS,
  SURFACE_QUERY_KEY,
  REQUEST_KEY_QUERY_KEY,
];

const isDataCaptureSurface = (value: string | undefined): value is DataCaptureSurface =>
  value === DataCaptureSurface.Client || value === DataCaptureSurface.Server;

const readSurface = (query: QueryRecord): DataCaptureSurface => {
  const [value] = getQueryStrings(query, SURFACE_QUERY_KEY);
  return isDataCaptureSurface(value) ? value : DataCaptureSurface.Client;
};

const readFilters = (query: QueryRecord, surface: DataCaptureSurface): DataCollectedFilters => {
  const placeIds = firstOnly(parseIntegerIdStrings(getQueryStrings(query, PLACE_QUERY_KEY)));
  const shared = {
    placeIds,
    placeVersions:
      placeIds === undefined
        ? undefined
        : firstOnly(parseIntegerNumbers(getQueryStrings(query, PLACE_VERSION_QUERY_KEY))),
    aggFps: readNumericRangeQuery(query, AGG_FPS_MIN_QUERY_KEY, AGG_FPS_MAX_QUERY_KEY),
    memoryUsagePercentage: readNumericRangeQuery(
      query,
      MEMORY_USAGE_MIN_QUERY_KEY,
      MEMORY_USAGE_MAX_QUERY_KEY,
    ),
  };
  const candidate =
    surface === DataCaptureSurface.Client
      ? {
          ...shared,
          platforms: parseEnumList(getQueryStrings(query, PLATFORM_QUERY_KEY), Platform),
          operatingSystems: parseEnumList(
            getQueryStrings(query, OPERATING_SYSTEM_QUERY_KEY),
            OperatingSystem,
          ),
          memoryCapacityMb: readNumericRangeQuery(
            query,
            MEMORY_CAPACITY_MIN_QUERY_KEY,
            MEMORY_CAPACITY_MAX_QUERY_KEY,
          ),
          sessionDurationMinutes: readNumericRangeQuery(
            query,
            SESSION_DURATION_MIN_QUERY_KEY,
            SESSION_DURATION_MAX_QUERY_KEY,
          ),
        }
      : {
          ...shared,
          uptimeMinutes: readNumericRangeQuery(query, UPTIME_MIN_QUERY_KEY, UPTIME_MAX_QUERY_KEY),
          targetingHighMemorySignal: readBooleanQuery(query, HIGH_MEMORY_QUERY_KEY),
          engineVersions: parseNonEmptyStrings(getQueryStrings(query, ENGINE_VERSION_QUERY_KEY)),
          serverTypes: parseEnumList(
            getQueryStrings(query, SERVER_TYPE_QUERY_KEY),
            CaptureServerType,
          ),
        };
  const parsed = DataCollectedFilterFormSchema.safeParse(candidate);
  return parsed.success ? parsed.data : DataCollectedFilterFormSchema.parse({});
};

const writeList = (
  queryParams: Record<string, QueryValue>,
  queryKey: string,
  values: readonly (string | number)[] | undefined,
): void => {
  if (values === undefined || values.length === 0) {
    return;
  }
  queryParams[queryKey] = toQueryValue(values.map(String));
};

const filtersToQueryParams = (
  surface: DataCaptureSurface,
  filters: DataCollectedFilters,
): Record<string, QueryValue> => {
  const queryParams: Record<string, QueryValue> = {};
  writeList(queryParams, PLACE_QUERY_KEY, filters.placeIds);
  if (filters.placeIds !== undefined && filters.placeIds.length > 0) {
    writeList(queryParams, PLACE_VERSION_QUERY_KEY, filters.placeVersions);
  }
  writeNumericRangeQuery(queryParams, AGG_FPS_MIN_QUERY_KEY, AGG_FPS_MAX_QUERY_KEY, filters.aggFps);
  writeNumericRangeQuery(
    queryParams,
    MEMORY_USAGE_MIN_QUERY_KEY,
    MEMORY_USAGE_MAX_QUERY_KEY,
    filters.memoryUsagePercentage,
  );
  if (surface === DataCaptureSurface.Client) {
    writeList(queryParams, PLATFORM_QUERY_KEY, filters.platforms);
    writeList(queryParams, OPERATING_SYSTEM_QUERY_KEY, filters.operatingSystems);
    writeNumericRangeQuery(
      queryParams,
      MEMORY_CAPACITY_MIN_QUERY_KEY,
      MEMORY_CAPACITY_MAX_QUERY_KEY,
      filters.memoryCapacityMb,
    );
    writeNumericRangeQuery(
      queryParams,
      SESSION_DURATION_MIN_QUERY_KEY,
      SESSION_DURATION_MAX_QUERY_KEY,
      filters.sessionDurationMinutes,
    );
    return queryParams;
  }
  writeNumericRangeQuery(
    queryParams,
    UPTIME_MIN_QUERY_KEY,
    UPTIME_MAX_QUERY_KEY,
    filters.uptimeMinutes,
  );
  if (filters.targetingHighMemorySignal === true) {
    writeBooleanQuery(queryParams, HIGH_MEMORY_QUERY_KEY, true);
  }
  writeList(queryParams, ENGINE_VERSION_QUERY_KEY, filters.engineVersions);
  writeList(queryParams, SERVER_TYPE_QUERY_KEY, filters.serverTypes);
  return queryParams;
};

const readRequestKey = (query: QueryRecord): string | undefined => {
  const [value] = getQueryStrings(query, REQUEST_KEY_QUERY_KEY);
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
};

export type DataCollectedUrlState = {
  readonly dateRange: DateRangeSelection;
  readonly filters: DataCollectedFilters;
  readonly requestKey: string | undefined;
  readonly surface: DataCaptureSurface;
};

const readDateRange = (query: QueryRecord): DateRangeSelection => {
  const dateRange = urlParamsToDateRange(query);
  // All is not one of this view's presets. A saved custom range the query would reject, such as
  // equal endpoints or a span past 30 days, also opens on the last day instead of failing to load.
  if (dateRange.preset === DateRangePreset.All || !isSupportedCaptureDateRange(dateRange)) {
    return { preset: DateRangePreset.Last1Day };
  }
  return dateRange;
};

export const urlParamsToDataCollectedState = (query: QueryRecord): DataCollectedUrlState => {
  const surface = readSurface(query);
  return {
    surface,
    dateRange: readDateRange(query),
    filters: readFilters(query, surface),
    requestKey: readRequestKey(query),
  };
};

export const syncDataCollectedStateToUrl = (
  router: Pick<NextRouter, 'query' | 'pathname' | 'replace'>,
  dateRange: DateRangeSelection,
  surface: DataCaptureSurface,
  filters: DataCollectedFilters,
  requestKey?: string,
): void => {
  const parsedRange = DateRangeSelectionSchema.parse(dateRange);
  const parsedFilters = DataCollectedFilterFormSchema.parse(
    dataCollectedFiltersToFormValues(filters),
  );
  replaceManagedQueryParams(router, DATA_COLLECTED_MANAGED_QUERY_KEYS, {
    ...dateRangeToQueryParams(parsedRange),
    ...filtersToQueryParams(surface, parsedFilters),
    ...(surface === DataCaptureSurface.Server ? { [SURFACE_QUERY_KEY]: surface } : {}),
    ...(requestKey === undefined ? {} : { [REQUEST_KEY_QUERY_KEY]: requestKey }),
  });
};
