import { z } from 'zod';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';
import { ClientSessionSchema } from './ClientSession';
import { ClientSessionExitReason } from './ClientSessionExitReason';
import {
  EMPTY_SESSION_FILTER_NUMERIC_RANGE,
  NormalizedSessionFilterNumericRangeSchema,
  omitUndefined,
  optionalArray,
  optionalSingle,
  scaleRange,
  SessionFilterNumericRangeSchema,
  type SessionFilterNumericRange,
} from './filterSchemaHelpers';
import { LogSeverity } from './LogSeverity';
import { OperatingSystem } from './OperatingSystem';
import { Platform } from './Platform';

export {
  EMPTY_SESSION_FILTER_NUMERIC_RANGE,
  SessionFilterNumericRangeSchema,
  type SessionFilterNumericRange,
};

export enum DateRangePreset {
  All = 'all',
  Last1Hour = 'last1Hour',
  Last1Day = 'last1Day',
  Last7Days = 'last7Days',
  Custom = 'custom',
}

export const DateRangeSelectionSchema = z
  .discriminatedUnion('preset', [
    z.object({ preset: z.literal(DateRangePreset.All) }),
    z.object({ preset: z.literal(DateRangePreset.Last1Hour) }),
    z.object({ preset: z.literal(DateRangePreset.Last1Day) }),
    z.object({ preset: z.literal(DateRangePreset.Last7Days) }),
    z.object({
      preset: z.literal(DateRangePreset.Custom),
      customStart: z.date(),
      customEnd: z.date(),
    }),
  ])
  .refine(
    (selection) =>
      selection.preset !== DateRangePreset.Custom ||
      selection.customEnd.getTime() >= selection.customStart.getTime(),
    {
      message: 'Custom date range end must not be before start',
      path: ['customEnd'],
    },
  );

export type DateRangeSelection = z.infer<typeof DateRangeSelectionSchema>;

export const DEFAULT_DATE_RANGE_SELECTION: DateRangeSelection = {
  preset: DateRangePreset.Last1Day,
};

const optionalFunnelName = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === '' ? undefined : trimmed;
  });

const optionalLargestStep = z
  .number()
  .int()
  .positive()
  .nullable()
  .optional()
  .transform((value) => value ?? undefined);

/** Place IDs are free text in the drawer; keep only the well-formed integers. */
const toPlaceIds = (placeIds: string[] | undefined): number[] | undefined => {
  const parsedPlaceIds = (placeIds ?? []).flatMap((placeId) => {
    const trimmedPlaceId = placeId.trim();
    const parsedPlaceId = Number(trimmedPlaceId);
    return trimmedPlaceId !== '' && Number.isInteger(parsedPlaceId) ? [parsedPlaceId] : [];
  });
  return parsedPlaceIds.length > 0 ? parsedPlaceIds : undefined;
};

const LogDateRangeSchema = z
  .object({
    min: z.date().optional(),
    max: z.date().optional(),
  })
  .refine(({ min, max }) => min == null || max == null || max.getTime() >= min.getTime(), {
    message: 'Log filter date range max must not be before min',
    path: ['max'],
  });

/** Client- and server-log filters, normalized into sparse endpoint-filter state. */
export const LogFilterSchema = z
  .object({
    dateRange: LogDateRangeSchema.optional(),
    severities: optionalArray(z.enum(LogSeverity)),
    logSearchKey: z
      .string()
      .optional()
      .transform((value) => {
        const normalizedValue = value?.trim();
        return normalizedValue === '' ? undefined : normalizedValue;
      }),
  })
  .transform(omitUndefined);

export type LogFilter = z.infer<typeof LogFilterSchema>;

/**
 * Session browser filters, normalized into sparse applied-filter state.
 *
 * The drawer renders only the fields it owns. URL-only filters such as `sessionIds` still live in
 * this shared state so chips, URL updates, and API options can treat every applied filter alike.
 */
export const SessionFilterFormSchema = z
  .object({
    sessionIds: optionalArray(ClientSessionSchema.shape.id),
    placeIds: optionalSingle(z.string()),
    placeVersions: optionalSingle(z.number()),
    platforms: optionalArray(z.enum(Platform)),
    operatingSystems: optionalArray(z.enum(OperatingSystem)),
    exitReasons: optionalArray(z.enum(ClientSessionExitReason)),
    customEventNames: optionalArray(z.string()),
    funnelName: optionalFunnelName,
    largestStep: optionalLargestStep,
    hasPlayerSupportRequest: z
      .boolean()
      .optional()
      .transform((hasPlayerSupportRequest) =>
        hasPlayerSupportRequest === true ? true : undefined,
      ),
    // Unlike the other flags this one is on by default, so `false` has to survive normalization to
    // record that the creator opted out.
    hasSessionLog: z.boolean().optional(),
    hasMicroProfiler: z
      .boolean()
      .optional()
      .transform((hasMicroProfiler) => (hasMicroProfiler === true ? true : undefined)),
    hasSceneAnalysis: z
      .boolean()
      .optional()
      .transform((hasSceneAnalysis) => (hasSceneAnalysis === true ? true : undefined)),
    clientDeviceRamMegabytes: NormalizedSessionFilterNumericRangeSchema,
    durationMinutes: NormalizedSessionFilterNumericRangeSchema,
    minFps: NormalizedSessionFilterNumericRangeSchema,
    clientUsedMemoryMegabytes: NormalizedSessionFilterNumericRangeSchema,
  })
  .transform((filters) =>
    omitUndefined({
      ...filters,
      // A step is only meaningful alongside the funnel it belongs to.
      largestStep: filters.funnelName === undefined ? undefined : filters.largestStep,
    }),
  );

/** Values React Hook Form holds, before the schema normalizes them. */
export type SessionFilterFormValues = z.input<typeof SessionFilterFormSchema>;
export type SessionFilters = z.output<typeof SessionFilterFormSchema>;

/**
 * Sessions without a session log cannot be debugged, so the browser filters them out until the
 * creator opts out. The URL only carries this filter when it differs from the default.
 */
export const DEFAULT_HAS_SESSION_LOG = true;

export const DEFAULT_SESSION_FILTER_FORM_VALUES: SessionFilterFormValues = {
  sessionIds: [],
  placeIds: [],
  placeVersions: [],
  funnelName: '',
  largestStep: null,
  customEventNames: [],
  hasPlayerSupportRequest: false,
  hasSessionLog: DEFAULT_HAS_SESSION_LOG,
  hasMicroProfiler: false,
  hasSceneAnalysis: false,
  platforms: [],
  operatingSystems: [],
  clientDeviceRamMegabytes: EMPTY_SESSION_FILTER_NUMERIC_RANGE,
  durationMinutes: EMPTY_SESSION_FILTER_NUMERIC_RANGE,
  minFps: EMPTY_SESSION_FILTER_NUMERIC_RANGE,
  clientUsedMemoryMegabytes: EMPTY_SESSION_FILTER_NUMERIC_RANGE,
  exitReasons: [],
};

/**
 * `PlaySessionQueryPlaySessionsRequest` derived from the filter schema: the date range comes from
 * outside the filters, and fields whose API names or units differ are mapped here.
 */
export const SessionFilterOptionsSchema = SessionFilterFormSchema.and(
  z.object({
    startTime: z.date().optional(),
    endTime: z.date().optional(),
  }),
)
  .transform(
    ({
      sessionIds,
      placeIds,
      placeVersions,
      durationMinutes,
      hasSessionLog,
      funnelName,
      largestStep,
      ...queryOptions
    }) => {
      const parsedPlaceIds = toPlaceIds(placeIds);
      return omitUndefined({
        ...queryOptions,
        playSessionIds: sessionIds,
        // `false` would restrict results to sessions *without* a log; opting out means both.
        hasSessionLog: hasSessionLog === true ? true : undefined,
        placeIds: parsedPlaceIds,
        // Versions are only meaningful alongside the place they belong to.
        placeVersions: parsedPlaceIds === undefined ? undefined : placeVersions,
        funnelName,
        largestStep: funnelName === undefined ? undefined : largestStep,
        durationMilliseconds: scaleRange(durationMinutes, MILLISECONDS_PER_MINUTE),
      });
    },
  )
  .refine(
    ({ startTime, endTime }) =>
      startTime == null || endTime == null || endTime.getTime() >= startTime.getTime(),
    { message: 'Session query endTime must not be before startTime', path: ['endTime'] },
  );

export type SessionFilterOptions = z.infer<typeof SessionFilterOptionsSchema>;
