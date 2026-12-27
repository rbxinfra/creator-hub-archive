import { z } from 'zod';
import { CLIENT_SESSION_LOG_RETENTION_DAYS } from '@modules/universe-observability/types/ClientSession';
import {
  DateRangePreset,
  type DateRangeSelection,
} from '@modules/universe-observability/types/Filters';
import {
  NormalizedSessionFilterNumericRangeSchema,
  omitUndefined,
  optionalArray,
  optionalSingle,
  type SessionFilterNumericRange,
} from '@modules/universe-observability/types/filterSchemaHelpers';
import { OperatingSystem } from '@modules/universe-observability/types/OperatingSystem';
import { Platform } from '@modules/universe-observability/types/Platform';
import { getDateRangeBounds } from '@modules/universe-observability/utils/filterUtils';
import {
  isOptionalDurationMinutesRange,
  isOptionalPercentageRange,
  isOptionalUInt32IntegerRange,
  minutesToSecondsRange,
} from '../utils/dataCaptureFormValidation';
import { CaptureServerType, CaptureSurface, type CaptureQueryRequest } from './dataCapture';
import { DataCaptureSurface } from './dataCaptureRequestFormValues';

const MILLISECONDS_PER_DAY = 86_400_000;

/** The management API rejects a window longer than this, and a start that is not before the end. */
export const CAPTURE_QUERY_MAX_WINDOW_MS = 30 * MILLISECONDS_PER_DAY;

const percentageRangeSchema = NormalizedSessionFilterNumericRangeSchema.refine(
  (range) => range === undefined || isOptionalPercentageRange(range),
  { message: 'memory usage percentage must be from 0 to 100' },
);

const uint32RangeSchema = NormalizedSessionFilterNumericRangeSchema.refine(
  (range) => range === undefined || isOptionalUInt32IntegerRange(range),
  { message: 'value must be an unsigned 32-bit integer' },
);

const durationMinutesSchema = NormalizedSessionFilterNumericRangeSchema.refine(
  (range) => range === undefined || isOptionalDurationMinutesRange(range),
  { message: 'duration in seconds must fit an unsigned 32-bit integer' },
);

export const DataCollectedFilterFormSchema = z
  .object({
    placeIds: optionalSingle(z.string()),
    placeVersions: optionalSingle(z.number()),
    platforms: optionalArray(z.enum(Platform)),
    operatingSystems: optionalArray(z.enum(OperatingSystem)),
    memoryCapacityMb: uint32RangeSchema,
    sessionDurationMinutes: durationMinutesSchema,
    aggFps: uint32RangeSchema,
    memoryUsagePercentage: percentageRangeSchema,
    uptimeMinutes: durationMinutesSchema,
    targetingHighMemorySignal: z
      .boolean()
      .optional()
      .transform((value) => (value === true ? true : undefined)),
    engineVersions: optionalArray(z.string()),
    serverTypes: optionalArray(z.enum(CaptureServerType)),
  })
  .transform((filters) =>
    omitUndefined({
      placeIds: filters.placeIds,
      placeVersions: filters.placeIds === undefined ? undefined : filters.placeVersions,
      platforms: filters.platforms,
      operatingSystems: filters.operatingSystems,
      memoryCapacityMb: filters.memoryCapacityMb,
      sessionDurationMinutes: filters.sessionDurationMinutes,
      aggFps: filters.aggFps,
      memoryUsagePercentage: filters.memoryUsagePercentage,
      uptimeMinutes: filters.uptimeMinutes,
      targetingHighMemorySignal: filters.targetingHighMemorySignal,
      engineVersions: filters.engineVersions,
      serverTypes: filters.serverTypes,
    }),
  );

export type DataCollectedFilterFormValues = z.input<typeof DataCollectedFilterFormSchema>;
export type DataCollectedFilters = z.output<typeof DataCollectedFilterFormSchema>;

const EMPTY_RANGE: SessionFilterNumericRange = {};

export const DEFAULT_DATA_COLLECTED_FILTER_FORM_VALUES: DataCollectedFilterFormValues = {
  placeIds: [],
  placeVersions: [],
  platforms: [],
  operatingSystems: [],
  memoryCapacityMb: EMPTY_RANGE,
  sessionDurationMinutes: EMPTY_RANGE,
  aggFps: EMPTY_RANGE,
  memoryUsagePercentage: EMPTY_RANGE,
  uptimeMinutes: EMPTY_RANGE,
  targetingHighMemorySignal: false,
  engineVersions: [],
  serverTypes: [],
};

export const dataCollectedFiltersToFormValues = (
  filters: DataCollectedFilters,
): DataCollectedFilterFormValues => {
  return {
    ...DEFAULT_DATA_COLLECTED_FILTER_FORM_VALUES,
    ...filters,
    targetingHighMemorySignal: filters.targetingHighMemorySignal === true,
  };
};

const definedMetadata = <Fields extends Record<string, unknown>>(
  fields: Fields,
): Partial<Fields> | undefined => {
  const defined = omitUndefined(fields);
  return Object.keys(defined).length === 0 ? undefined : defined;
};

const toPlaceIds = (placeIds: string[] | undefined): number[] | undefined => {
  const parsedPlaceIds = (placeIds ?? []).flatMap((placeId) => {
    const trimmedPlaceId = placeId.trim();
    const parsedPlaceId = Number(trimmedPlaceId);
    return trimmedPlaceId !== '' && Number.isInteger(parsedPlaceId) ? [parsedPlaceId] : [];
  });
  return parsedPlaceIds.length > 0 ? parsedPlaceIds : undefined;
};

/** Earliest start the picker can offer without exceeding the capture query window. */
export const earliestCaptureQueryTime = (now: Date = new Date()): Date =>
  new Date(now.getTime() - CAPTURE_QUERY_MAX_WINDOW_MS);

/**
 * A custom range the management API would reject. Relative presets are shorter than the window.
 * An equal start and end fails `startTime must be before endTime`, and a span past 30 days fails
 * the window limit.
 */
export const isSupportedCaptureDateRange = (
  dateRange: DateRangeSelection,
  now: Date = new Date(),
): boolean => {
  if (dateRange.preset !== DateRangePreset.Custom) {
    return true;
  }
  const spanMs = dateRange.customEnd.getTime() - dateRange.customStart.getTime();
  return (
    spanMs > 0 &&
    spanMs <= CAPTURE_QUERY_MAX_WINDOW_MS &&
    dateRange.customStart.getTime() <= now.getTime()
  );
};

/** `All` is the capture query's longest window. A shorter preset uses that preset's bounds. */
export const captureCollectedAtBounds = (
  dateRange: DateRangeSelection,
  now: Date = new Date(),
): { startTime: Date; endTime: Date } => {
  const bounds = getDateRangeBounds(dateRange, now);
  if (bounds?.min !== undefined && bounds.max !== undefined) {
    return { startTime: bounds.min, endTime: bounds.max };
  }
  return {
    startTime: new Date(now.getTime() - CLIENT_SESSION_LOG_RETENTION_DAYS * MILLISECONDS_PER_DAY),
    endTime: now,
  };
};

export const toCaptureQueryRequest = (
  surface: DataCaptureSurface,
  filters: DataCollectedFilters,
  dateRange: DateRangeSelection,
  now?: Date,
  captureRequestKey?: string,
): CaptureQueryRequest => {
  const placeIds = toPlaceIds(filters.placeIds);
  const { startTime, endTime } = captureCollectedAtBounds(dateRange, now);
  const shared = {
    startTime,
    // Relative presets end at "now". Sending the browser clock as `endTime` drops captures the
    // server has already stored when that clock lags, and it changes the query key on every read.
    // The API uses server time when `endTime` is omitted. A custom range keeps its chosen end.
    endTime: dateRange.preset === DateRangePreset.Custom ? endTime : undefined,
    surfaces: [
      surface === DataCaptureSurface.Client ? CaptureSurface.Client : CaptureSurface.Server,
    ],
    placeIds,
    placeVersions: placeIds === undefined ? undefined : filters.placeVersions,
    captureRequestKey,
  };
  if (surface === DataCaptureSurface.Client) {
    return omitUndefined({
      ...shared,
      clientMetadata: definedMetadata({
        platforms: filters.platforms,
        operatingSystems: filters.operatingSystems,
        memoryCapacityMb: filters.memoryCapacityMb,
        sessionDurationSeconds: minutesToSecondsRange(filters.sessionDurationMinutes ?? {}),
        aggFps: filters.aggFps,
        memoryUsagePercentage: filters.memoryUsagePercentage,
      }),
    });
  }
  return omitUndefined({
    ...shared,
    engineVersions: filters.engineVersions,
    serverMetadata: definedMetadata({
      serverTypes: filters.serverTypes,
      uptimeSeconds: minutesToSecondsRange(filters.uptimeMinutes ?? {}),
      targetingHighMemorySignal: filters.targetingHighMemorySignal,
      aggFps: filters.aggFps,
      memoryUsagePercentage: filters.memoryUsagePercentage,
    }),
  });
};

export const isAllDateRange = (dateRange: DateRangeSelection): boolean =>
  dateRange.preset === DateRangePreset.All;
