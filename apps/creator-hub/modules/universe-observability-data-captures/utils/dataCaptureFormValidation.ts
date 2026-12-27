import {
  CLIENT_SCENE_QUERY_OPTIONS,
  DATA_CAPTURE_KEY_PATTERN,
  MAX_CAPTURE_COUNT,
  MAX_FRAME_COUNT,
  MAX_MEMORY_USAGE_PERCENTAGE,
  MIN_CAPTURE_COUNT,
  MIN_FRAME_COUNT,
  MIN_MEMORY_USAGE_PERCENTAGE,
  MIN_PLACE_VERSION,
  SERVER_SCENE_QUERY_OPTIONS,
} from '../constants/dataCaptureFormConstants';
import { UINT32_MAX } from '../types/dataCaptureConfig';
import {
  type ClientSceneQuery,
  DataCaptureDataType,
  DataCaptureSurface,
  type DataCaptureDataType as DataCaptureDataTypeValue,
  type DataCaptureRequestFormValues,
  type DataCaptureSurface as DataCaptureSurfaceValue,
  type NumericRangeValue,
  type ServerSceneQuery,
} from '../types/dataCaptureRequestFormValues';

export type DataCaptureProfile =
  | 'clientMicroprofiler'
  | 'clientScene'
  | 'serverMicroprofiler'
  | 'serverScene';

const clientSceneQuerySet = new Set<string>(CLIENT_SCENE_QUERY_OPTIONS);
const serverSceneQuerySet = new Set<string>(SERVER_SCENE_QUERY_OPTIONS);

export const isClientSceneQuery = (value: string): value is ClientSceneQuery =>
  clientSceneQuerySet.has(value);

export const isServerSceneQuery = (value: string): value is ServerSceneQuery =>
  serverSceneQuerySet.has(value);

export const isDataCaptureSurface = (value: string): value is DataCaptureSurfaceValue =>
  value === DataCaptureSurface.Client || value === DataCaptureSurface.Server;

export const isDataCaptureDataType = (value: string): value is DataCaptureDataTypeValue =>
  value === DataCaptureDataType.MicroprofilerDump || value === DataCaptureDataType.SceneAnalysis;

export const getDataCaptureProfile = (
  surface: DataCaptureSurfaceValue | '',
  dataType: DataCaptureDataTypeValue | '',
): DataCaptureProfile | null => {
  if (!isDataCaptureSurface(surface) || !isDataCaptureDataType(dataType)) {
    return null;
  }
  if (surface === DataCaptureSurface.Client && dataType === DataCaptureDataType.MicroprofilerDump) {
    return 'clientMicroprofiler';
  }
  if (surface === DataCaptureSurface.Client && dataType === DataCaptureDataType.SceneAnalysis) {
    return 'clientScene';
  }
  if (surface === DataCaptureSurface.Server && dataType === DataCaptureDataType.MicroprofilerDump) {
    return 'serverMicroprofiler';
  }
  return 'serverScene';
};

/**
 * The config service rejects a key that starts with an underscore, or that contains `.rbx` in
 * any letter case, with a plain 400 that can't be matched back to the key field. The public API
 * checks the underscore and `.RBX.`. The config management service behind it rejects any `.rbx`.
 */
export const isReservedDataCaptureKey = (value: string): boolean =>
  value.startsWith('_') || value.toLowerCase().includes('.rbx');

export const isValidDataCaptureKey = (value: string): boolean =>
  DATA_CAPTURE_KEY_PATTERN.test(value) && !isReservedDataCaptureKey(value);

export const parseWholeNumber = (value: string): number | null => {
  if (!/^\d+$/.test(value)) {
    return null;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
};

export const isWholeNumberInRange = (value: string, min: number, max: number): boolean => {
  const parsed = parseWholeNumber(value);
  return parsed !== null && parsed >= min && parsed <= max;
};

/** Matches the config schema, which is wider than the presets the form offers. */
export const isValidFrameCount = (value: string): boolean =>
  isWholeNumberInRange(value, MIN_FRAME_COUNT, MAX_FRAME_COUNT);

export const isOptionalPositiveWholeNumber = (value: string): boolean => {
  if (value === '') {
    return true;
  }
  const parsed = parseWholeNumber(value);
  return parsed !== null && parsed >= MIN_PLACE_VERSION;
};

const isPercentageBound = (value: number | undefined): boolean =>
  value === undefined ||
  (Number.isFinite(value) &&
    value >= MIN_MEMORY_USAGE_PERCENTAGE &&
    value <= MAX_MEMORY_USAGE_PERCENTAGE);

export const isOptionalPercentageRange = (value: NumericRangeValue): boolean =>
  isPercentageBound(value.min) && isPercentageBound(value.max);

const minutesToWholeSeconds = (minutes: number): number => Math.round(minutes * 60);

/** The largest bound a whole-number range, such as memory capacity or frame rate, can hold. */
export const MAX_UINT32_BOUND = UINT32_MAX;

/**
 * The longest duration a creator can type: the config keeps whole seconds in an unsigned 32-bit
 * integer, and the form takes minutes to one decimal place. A saved bound can be one tenth of a
 * minute longer (4,294,967,295 seconds shows as 71,582,788.3), so check the seconds that would be
 * saved, not this value.
 */
export const MAX_DURATION_MINUTES = Math.floor((UINT32_MAX / 60) * 10) / 10;

const isBoundUpTo = (value: number | undefined, max: number): boolean =>
  value === undefined || (Number.isFinite(value) && value >= 0 && value <= max);

/** A range the config stores as unsigned 32-bit integers. The form already limits decimals. */
export const isOptionalUInt32Range = (value: NumericRangeValue): boolean =>
  isBoundUpTo(value.min, MAX_UINT32_BOUND) && isBoundUpTo(value.max, MAX_UINT32_BOUND);

const isUInt32Integer = (value: number | undefined): boolean =>
  value === undefined || (Number.isInteger(value) && value >= 0 && value <= MAX_UINT32_BOUND);

/** A query bound the management API binds as an unsigned 32-bit integer. */
export const isOptionalUInt32IntegerRange = (value: NumericRangeValue): boolean =>
  isUInt32Integer(value.min) && isUInt32Integer(value.max);

/**
 * Duration and uptime are entered in minutes and sent as whole seconds. The seconds have to fit
 * an unsigned 32-bit integer, which a large minute value does not.
 */
export const isOptionalDurationMinutesRange = (value: NumericRangeValue): boolean => {
  const seconds = minutesToSecondsRange(value);
  return seconds === undefined || (isUInt32Integer(seconds.min) && isUInt32Integer(seconds.max));
};

/** The form collects a duration in minutes. The config stores whole seconds. */
export const minutesToSecondsRange = (
  value: NumericRangeValue,
): { min?: number; max?: number } | undefined => {
  const min = value.min === undefined ? undefined : minutesToWholeSeconds(value.min);
  const max = value.max === undefined ? undefined : minutesToWholeSeconds(value.max);
  if (min === undefined && max === undefined) {
    return undefined;
  }
  return {
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
  };
};

export const isDefineStepValid = (
  values: Pick<
    DataCaptureRequestFormValues,
    | 'key'
    | 'numberOfCaptures'
    | 'surface'
    | 'dataType'
    | 'clientMicroprofilerFrameCount'
    | 'serverMicroprofilerFrameCount'
    | 'clientSceneQueries'
    | 'serverSceneQueries'
  >,
): boolean => {
  if (!isValidDataCaptureKey(values.key)) {
    return false;
  }
  if (!isWholeNumberInRange(values.numberOfCaptures, MIN_CAPTURE_COUNT, MAX_CAPTURE_COUNT)) {
    return false;
  }
  const profile = getDataCaptureProfile(values.surface, values.dataType);
  if (profile === 'clientMicroprofiler') {
    return isValidFrameCount(values.clientMicroprofilerFrameCount);
  }
  if (profile === 'clientScene') {
    return values.clientSceneQueries.length > 0;
  }
  if (profile === 'serverMicroprofiler') {
    return isValidFrameCount(values.serverMicroprofilerFrameCount);
  }
  if (profile === 'serverScene') {
    return values.serverSceneQueries.length > 0;
  }
  return false;
};
