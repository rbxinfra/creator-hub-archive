import { CreatorConfigsPublicApiHttpError } from '@modules/clients/creatorConfigsPublicApi';
import {
  DataCaptureConfigBranches,
  type DataCaptureConfigBranch,
} from '../types/dataCaptureConfig';
import type { DataCaptureRequestFormValues } from '../types/dataCaptureRequestFormValues';

/** Form fields a config-service validation error can be attached to. */
export type DataCaptureServerErrorField = keyof Pick<
  DataCaptureRequestFormValues,
  | 'key'
  | 'numberOfCaptures'
  | 'clientMicroprofilerFrameCount'
  | 'serverMicroprofilerFrameCount'
  | 'clientSceneQueries'
  | 'serverSceneQueries'
  | 'placeId'
  | 'placeVersion'
  | 'platform'
  | 'operatingSystem'
  | 'sessionDurationMinutes'
  | 'memoryCapacityMegabytes'
  | 'memoryUsagePercentage'
  | 'clientFrameRate'
  | 'serverFrameRate'
  | 'serverUptimeMinutes'
  | 'highMemorySignal'
>;

/** Define-step fields. A server error on one of these sends the form back to Define. */
export const DEFINE_STEP_FIELDS = [
  'key',
  'numberOfCaptures',
  'clientMicroprofilerFrameCount',
  'serverMicroprofilerFrameCount',
  'clientSceneQueries',
  'serverSceneQueries',
] as const satisfies readonly DataCaptureServerErrorField[];

const SERVER_ERROR_FIELDS = [
  'key',
  'numberOfCaptures',
  'clientMicroprofilerFrameCount',
  'serverMicroprofilerFrameCount',
  'clientSceneQueries',
  'serverSceneQueries',
  'placeId',
  'placeVersion',
  'platform',
  'operatingSystem',
  'sessionDurationMinutes',
  'memoryCapacityMegabytes',
  'memoryUsagePercentage',
  'clientFrameRate',
  'serverFrameRate',
  'serverUptimeMinutes',
  'highMemorySignal',
] as const satisfies readonly DataCaptureServerErrorField[];

const SERVER_ERROR_FIELD_SET = new Set<string>(SERVER_ERROR_FIELDS);

export const isDataCaptureServerErrorField = (
  field: string,
): field is DataCaptureServerErrorField => SERVER_ERROR_FIELD_SET.has(field);

const DEFINE_STEP_FIELD_SET = new Set<string>(DEFINE_STEP_FIELDS);

export const isDefineStepField = (
  field: DataCaptureServerErrorField,
): field is (typeof DEFINE_STEP_FIELDS)[number] => DEFINE_STEP_FIELD_SET.has(field);

export type ParsedDataCaptureSaveError = {
  /** Validation `code` for each form field the response pointed at. The first code wins. */
  fieldErrors: Partial<Record<DataCaptureServerErrorField, string>>;
  /** True when at least one error could not be attached to a field, or the body could not be read. */
  hasUnmapped: boolean;
};

const CLIENT_BRANCHES = new Set<DataCaptureConfigBranch>([
  DataCaptureConfigBranches.ClientMicroprofiler,
  DataCaptureConfigBranches.ClientSceneAnalysis,
]);

const BRANCHES = new Set<string>(Object.values(DataCaptureConfigBranches));

const isBranch = (value: string): value is DataCaptureConfigBranch => BRANCHES.has(value);

/** Drops `queries[0]` indexes and a trailing `.min` or `.max`, which belong to the same field. */
const normalizePath = (path: string): string =>
  path.replaceAll(/\[\d+\]/g, '').replace(/\.(?:min|max)$/, '');

const fieldForBranchPath = (
  branch: DataCaptureConfigBranch,
  path: string,
): DataCaptureServerErrorField | undefined => {
  switch (path) {
    case 'max_count':
      return 'numberOfCaptures';
    case 'frame_count':
      if (branch === DataCaptureConfigBranches.ClientMicroprofiler) {
        return 'clientMicroprofilerFrameCount';
      }
      if (branch === DataCaptureConfigBranches.ServerMicroprofiler) {
        return 'serverMicroprofilerFrameCount';
      }
      return undefined;
    case 'queries':
      if (branch === DataCaptureConfigBranches.ClientSceneAnalysis) {
        return 'clientSceneQueries';
      }
      if (branch === DataCaptureConfigBranches.ServerSceneAnalysis) {
        return 'serverSceneQueries';
      }
      return undefined;
    case 'targeting.agg_fps':
      return CLIENT_BRANCHES.has(branch) ? 'clientFrameRate' : 'serverFrameRate';
    case 'targeting.place_target.place_id':
      return 'placeId';
    case 'targeting.place_target.place_version':
      return 'placeVersion';
    case 'targeting.platform':
      return 'platform';
    case 'targeting.operating_system':
      return 'operatingSystem';
    case 'targeting.session_duration_seconds_range':
      return 'sessionDurationMinutes';
    case 'targeting.memory_capacity_mb_range':
      return 'memoryCapacityMegabytes';
    case 'targeting.memory_usage_percentage_range':
      return 'memoryUsagePercentage';
    case 'targeting.uptime_seconds_range':
      return 'serverUptimeMinutes';
    case 'targeting.targeting_high_memory_signal':
      return 'highMemorySignal';
    default:
      return undefined;
  }
};

/**
 * Maps `<entryKey>.<branch>.<path>` onto a form field.
 * The entry key is matched as a prefix because keys may contain dots.
 */
const fieldForServerKey = (
  serverKey: string,
  entryKey: string,
  code: string,
): DataCaptureServerErrorField | undefined => {
  if (serverKey === entryKey) {
    return code === 'InvalidEntryKeyFormat' ? 'key' : undefined;
  }
  const prefix = `${entryKey}.`;
  if (!serverKey.startsWith(prefix)) {
    return undefined;
  }
  const remainder = serverKey.slice(prefix.length);
  const dotIndex = remainder.indexOf('.');
  const branch = dotIndex === -1 ? remainder : remainder.slice(0, dotIndex);
  const path = dotIndex === -1 ? '' : remainder.slice(dotIndex + 1);
  if (!isBranch(branch)) {
    return undefined;
  }
  return fieldForBranchPath(branch, normalizePath(path));
};

const readValidationErrors = (error: unknown): readonly unknown[] | undefined => {
  if (!(error instanceof CreatorConfigsPublicApiHttpError)) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(error.bodyText);
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null || !('validationErrors' in parsed)) {
    return undefined;
  }
  const { validationErrors } = parsed;
  return Array.isArray(validationErrors) ? validationErrors : undefined;
};

/**
 * True when the server rejected a publish because the draft matches what is already published.
 * The entry already has the requested value, so callers treat it as a successful no-op.
 */
export const isEmptyDraftError = (error: unknown): boolean =>
  readValidationErrors(error)?.some(
    (entry) =>
      typeof entry === 'object' && entry !== null && 'code' in entry && entry.code === 'EmptyDraft',
  ) ?? false;

const UNMAPPED: ParsedDataCaptureSaveError = { fieldErrors: {}, hasUnmapped: true };

/**
 * Reads a creator-configs-public-api 400 body into form fields.
 * An error that is not a field validation error is reported as unmapped.
 */
export const parseDataCaptureSaveError = (
  error: unknown,
  entryKey: string,
): ParsedDataCaptureSaveError => {
  const validationErrors = readValidationErrors(error);
  if (validationErrors === undefined || validationErrors.length === 0) {
    return UNMAPPED;
  }

  const fieldErrors: ParsedDataCaptureSaveError['fieldErrors'] = {};
  let hasUnmapped = false;
  for (const entry of validationErrors) {
    if (typeof entry !== 'object' || entry === null) {
      hasUnmapped = true;
      continue;
    }
    const serverKey = 'key' in entry && typeof entry.key === 'string' ? entry.key : undefined;
    const code = 'code' in entry && typeof entry.code === 'string' ? entry.code : '';
    const field =
      serverKey === undefined ? undefined : fieldForServerKey(serverKey, entryKey, code);
    if (field === undefined) {
      hasUnmapped = true;
      continue;
    }
    fieldErrors[field] ??= code;
  }

  return { fieldErrors, hasUnmapped };
};
