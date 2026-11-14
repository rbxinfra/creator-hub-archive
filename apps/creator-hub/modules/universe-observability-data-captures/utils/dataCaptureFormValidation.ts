import {
  CLIENT_SCENE_QUERY_OPTIONS,
  DATA_CAPTURE_KEY_PATTERN,
  MAX_CAPTURE_COUNT,
  MAX_MEMORY_USAGE_PERCENTAGE,
  MICROPROFILER_FRAME_COUNTS,
  MIN_CAPTURE_COUNT,
  MIN_MEMORY_USAGE_PERCENTAGE,
  MIN_PLACE_VERSION,
  SERVER_SCENE_QUERY_OPTIONS,
  type MicroprofilerFrameCount,
} from '../constants/dataCaptureFormConstants';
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

const frameCountSet = new Set<string>(MICROPROFILER_FRAME_COUNTS);
const clientSceneQuerySet = new Set<string>(CLIENT_SCENE_QUERY_OPTIONS);
const serverSceneQuerySet = new Set<string>(SERVER_SCENE_QUERY_OPTIONS);

export const isMicroprofilerFrameCount = (value: string): value is MicroprofilerFrameCount =>
  frameCountSet.has(value);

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

export const isValidDataCaptureKey = (value: string): boolean =>
  DATA_CAPTURE_KEY_PATTERN.test(value);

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
    return isMicroprofilerFrameCount(values.clientMicroprofilerFrameCount);
  }
  if (profile === 'clientScene') {
    return values.clientSceneQueries.length > 0;
  }
  if (profile === 'serverMicroprofiler') {
    return isMicroprofilerFrameCount(values.serverMicroprofilerFrameCount);
  }
  if (profile === 'serverScene') {
    return values.serverSceneQueries.length > 0;
  }
  return false;
};
