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
  isOptionalPercentageRange,
  minutesToSecondsRange,
} from '../utils/dataCaptureFormValidation';
import { CaptureSurface, type CaptureQueryRequest } from './dataCapture';
import { DataCaptureSurface } from './dataCaptureRequestFormValues';

const MILLISECONDS_PER_DAY = 86_400_000;

const percentageRangeSchema = NormalizedSessionFilterNumericRangeSchema.refine(
  (range) => range === undefined || isOptionalPercentageRange(range),
  { message: 'memory usage percentage must be from 0 to 100' },
);

export const DataCollectedFilterFormSchema = z
  .object({
    placeIds: optionalSingle(z.string()),
    placeVersions: optionalSingle(z.number()),
    platforms: optionalArray(z.enum(Platform)),
    operatingSystems: optionalArray(z.enum(OperatingSystem)),
    memoryCapacityMb: NormalizedSessionFilterNumericRangeSchema,
    sessionDurationMinutes: NormalizedSessionFilterNumericRangeSchema,
    aggFps: NormalizedSessionFilterNumericRangeSchema,
    memoryUsagePercentage: percentageRangeSchema,
    uptimeMinutes: NormalizedSessionFilterNumericRangeSchema,
    targetingHighMemorySignal: z
      .boolean()
      .optional()
      .transform((value) => (value === true ? true : undefined)),
    engineVersions: optionalArray(z.string()),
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
  const shared = {
    ...captureCollectedAtBounds(dateRange, now),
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
      uptimeSeconds: minutesToSecondsRange(filters.uptimeMinutes ?? {}),
      targetingHighMemorySignal: filters.targetingHighMemorySignal,
      aggFps: filters.aggFps,
      memoryUsagePercentage: filters.memoryUsagePercentage,
    }),
  });
};

export const isAllDateRange = (dateRange: DateRangeSelection): boolean =>
  dateRange.preset === DateRangePreset.All;
