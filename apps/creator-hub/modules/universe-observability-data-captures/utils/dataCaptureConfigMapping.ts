import {
  DataCaptureConfigBranches,
  DataCaptureConfigSchema,
  SceneQuery,
  getDataCaptureBranch,
  type ClientTargeting,
  type DataCaptureConfig,
  type PlaceTarget,
  type ServerTargeting,
} from '../types/dataCaptureConfig';
import {
  ClientSceneQuery,
  DataCaptureDataType,
  DataCaptureSurface,
  ServerSceneQuery,
  defaultDataCaptureRequestFormValues,
  type DataCaptureRequestFormValues,
  type NumericRangeValue,
} from '../types/dataCaptureRequestFormValues';
import { getDataCaptureProfile, minutesToSecondsRange } from './dataCaptureFormValidation';

const CLIENT_SCENE_QUERY_TO_CONFIG = {
  [ClientSceneQuery.ScriptMemory]: SceneQuery.ScriptMemory,
  [ClientSceneQuery.InstanceComposition]: SceneQuery.InstanceComposition,
  [ClientSceneQuery.TriangleComposition]: SceneQuery.TriangleComposition,
  [ClientSceneQuery.AnimationMemory]: SceneQuery.AnimationMemory,
  [ClientSceneQuery.AudioMemory]: SceneQuery.AudioMemory,
} as const satisfies Record<ClientSceneQuery, SceneQuery>;

const SERVER_SCENE_QUERY_TO_CONFIG = {
  [ServerSceneQuery.ScriptMemory]: SceneQuery.ScriptMemory,
  [ServerSceneQuery.InstanceComposition]: SceneQuery.InstanceComposition,
  [ServerSceneQuery.UnparentedInstances]: SceneQuery.UnparentedInstances,
} as const satisfies Record<ServerSceneQuery, SceneQuery>;

// The config schema only allows these queries per surface, so each map covers every value
// `getDataCaptureBranch` can return and needs no fallback.
const CONFIG_TO_CLIENT_SCENE_QUERY = {
  [SceneQuery.ScriptMemory]: ClientSceneQuery.ScriptMemory,
  [SceneQuery.InstanceComposition]: ClientSceneQuery.InstanceComposition,
  [SceneQuery.TriangleComposition]: ClientSceneQuery.TriangleComposition,
  [SceneQuery.AnimationMemory]: ClientSceneQuery.AnimationMemory,
  [SceneQuery.AudioMemory]: ClientSceneQuery.AudioMemory,
} as const;

const CONFIG_TO_SERVER_SCENE_QUERY = {
  [SceneQuery.ScriptMemory]: ServerSceneQuery.ScriptMemory,
  [SceneQuery.InstanceComposition]: ServerSceneQuery.InstanceComposition,
  [SceneQuery.UnparentedInstances]: ServerSceneQuery.UnparentedInstances,
} as const;

/** A range with no bounds is left out of the config. The config rejects an empty range. */
const toRange = (value: NumericRangeValue): { min?: number; max?: number } | undefined => {
  if (value.min === undefined && value.max === undefined) {
    return undefined;
  }
  return {
    ...(value.min === undefined ? {} : { min: value.min }),
    ...(value.max === undefined ? {} : { max: value.max }),
  };
};

/** The form shows minutes with one decimal place, so a tenth of a minute is the finest step. */
const SECONDS_PER_TENTH_OF_MINUTE = 6;
const TENTHS_PER_MINUTE = 10;

const secondsToMinutes = (seconds: number): number =>
  Math.round(seconds / SECONDS_PER_TENTH_OF_MINUTE) / TENTHS_PER_MINUTE;

/**
 * The seconds to save for a duration shown in minutes. A bound whose displayed value is the one
 * it was opened with keeps its saved seconds, so an unrelated edit doesn't round 61 s to 60 s.
 * A bound the creator changed is converted from the minutes they entered.
 */
export const secondsRangeToSave = (
  minutes: NumericRangeValue,
  saved: NumericRangeValue,
): { min?: number; max?: number } | undefined => {
  const converted = minutesToSecondsRange(minutes);
  if (converted === undefined) {
    return undefined;
  }
  const bound = (key: 'min' | 'max'): number | undefined => {
    const shown = minutes[key];
    const savedSeconds = saved[key];
    return shown !== undefined &&
      savedSeconds !== undefined &&
      secondsToMinutes(savedSeconds) === shown
      ? savedSeconds
      : converted[key];
  };
  const min = bound('min');
  const max = bound('max');
  if (min !== undefined && max !== undefined && min > max) {
    // A kept bound can sit just past a bound that was typed afterwards, such as a saved minimum
    // of 61 seconds with a new maximum of 1.0 minute. The form shows the rounded values and they
    // are in order, so the shown pair is saved rather than a pair the server would refuse.
    return converted;
  }
  return {
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
  };
};

/**
 * The form edits one place version. When the place and that version are as they were saved, the
 * whole saved list goes back out, so an unrelated edit doesn't drop the other versions. Changing
 * either one replaces the list with the version in the form.
 */
const placeVersionsToSave = ({
  placeId,
  placeVersion,
  savedPlace,
}: Pick<DataCaptureRequestFormValues, 'placeId' | 'placeVersion' | 'savedPlace'>): number[] => {
  if (placeVersion === '') {
    return [];
  }
  const [firstSaved] = savedPlace.versions;
  if (
    placeId === savedPlace.placeId &&
    firstSaved !== undefined &&
    placeVersion === String(firstSaved)
  ) {
    return savedPlace.versions;
  }
  return [Number(placeVersion)];
};

const toPlaceTarget = (
  values: Pick<DataCaptureRequestFormValues, 'placeId' | 'placeVersion' | 'savedPlace'>,
): PlaceTarget | undefined => {
  if (values.placeId === '') {
    return undefined;
  }
  const versions = placeVersionsToSave(values);
  // The ids are int64 and go out as numbers. The schema rejects one that isn't a safe integer.
  return {
    place_id: Number(values.placeId),
    ...(versions.length === 0 ? {} : { place_version: versions }),
  };
};

/**
 * Drops the `undefined` fields. The result is untyped on purpose: the output of `buildConfig`
 * goes through `DataCaptureConfigSchema`, which is what checks its shape.
 */
const withoutUndefined = (value: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));

const isEmpty = (value: object): boolean => Object.keys(value).length === 0;

const toClientTargeting = (
  values: DataCaptureRequestFormValues,
): Record<string, unknown> | undefined => {
  const targeting = withoutUndefined({
    place_target: toPlaceTarget(values),
    platform: values.platform.length > 0 ? values.platform : undefined,
    operating_system: values.operatingSystem.length > 0 ? values.operatingSystem : undefined,
    session_duration_seconds_range: secondsRangeToSave(
      values.sessionDurationMinutes,
      values.savedDurationSeconds.sessionDuration,
    ),
    memory_capacity_mb_range: toRange(values.memoryCapacityMegabytes),
    memory_usage_percentage_range: toRange(values.memoryUsagePercentage),
    agg_fps: toRange(values.clientFrameRate),
  });
  return isEmpty(targeting) ? undefined : targeting;
};

const toServerTargeting = (
  values: DataCaptureRequestFormValues,
): Record<string, unknown> | undefined => {
  const targeting = withoutUndefined({
    place_target: toPlaceTarget(values),
    targeting_high_memory_signal: values.highMemorySignal ? true : undefined,
    memory_usage_percentage_range: toRange(values.memoryUsagePercentage),
    agg_fps: toRange(values.serverFrameRate),
    uptime_seconds_range: secondsRangeToSave(
      values.serverUptimeMinutes,
      values.savedDurationSeconds.serverUptime,
    ),
  });
  return isEmpty(targeting) ? undefined : targeting;
};

const buildConfig = (values: DataCaptureRequestFormValues): unknown => {
  const profile = getDataCaptureProfile(values.surface, values.dataType);
  const maxCount = Number(values.numberOfCaptures);
  switch (profile) {
    case 'clientMicroprofiler':
      return {
        [DataCaptureConfigBranches.ClientMicroprofiler]: withoutUndefined({
          max_count: maxCount,
          frame_count: Number(values.clientMicroprofilerFrameCount),
          targeting: toClientTargeting(values),
        }),
      };
    case 'serverMicroprofiler':
      return {
        [DataCaptureConfigBranches.ServerMicroprofiler]: withoutUndefined({
          max_count: maxCount,
          frame_count: Number(values.serverMicroprofilerFrameCount),
          targeting: toServerTargeting(values),
        }),
      };
    case 'clientScene':
      return {
        [DataCaptureConfigBranches.ClientSceneAnalysis]: withoutUndefined({
          max_count: maxCount,
          queries: values.clientSceneQueries.map((query) => CLIENT_SCENE_QUERY_TO_CONFIG[query]),
          targeting: toClientTargeting(values),
        }),
      };
    case 'serverScene':
      return {
        [DataCaptureConfigBranches.ServerSceneAnalysis]: withoutUndefined({
          max_count: maxCount,
          queries: values.serverSceneQueries.map((query) => SERVER_SCENE_QUERY_TO_CONFIG[query]),
          targeting: toServerTargeting(values),
        }),
      };
    case null:
      break;
  }
  return null;
};

/**
 * Builds the `TargetedDataCaptures` entry value from the form. Returns `null` when the values
 * don't form a config the schema accepts, so the caller never sends a value the server rejects.
 */
export const dataCaptureFormValuesToConfig = (
  values: DataCaptureRequestFormValues,
): DataCaptureConfig | null => {
  const parsed = DataCaptureConfigSchema.safeParse(buildConfig(values));
  return parsed.success ? parsed.data : null;
};

const secondsRangeToMinutes = (
  range: { min?: number; max?: number } | undefined,
): NumericRangeValue => ({
  ...(range?.min === undefined ? {} : { min: secondsToMinutes(range.min) }),
  ...(range?.max === undefined ? {} : { max: secondsToMinutes(range.max) }),
});

const rangeValue = (range: { min?: number; max?: number } | undefined): NumericRangeValue => ({
  ...(range?.min === undefined ? {} : { min: range.min }),
  ...(range?.max === undefined ? {} : { max: range.max }),
});

/**
 * The form shows the first place version. The whole list is kept in `savedPlace` and saved again
 * unless the place or that version is changed.
 */
const placeValues = (
  placeTarget: PlaceTarget | undefined,
): Pick<DataCaptureRequestFormValues, 'placeId' | 'placeVersion' | 'savedPlace'> => {
  const placeId = placeTarget === undefined ? '' : String(placeTarget.place_id);
  const versions = placeTarget?.place_version ?? [];
  return {
    placeId,
    placeVersion: versions[0] === undefined ? '' : String(versions[0]),
    savedPlace: { placeId, versions },
  };
};

const clientTargetingValues = (
  targeting: ClientTargeting | undefined,
): Partial<DataCaptureRequestFormValues> => ({
  ...placeValues(targeting?.place_target),
  platform: targeting?.platform ?? [],
  operatingSystem: targeting?.operating_system ?? [],
  sessionDurationMinutes: secondsRangeToMinutes(targeting?.session_duration_seconds_range),
  savedDurationSeconds: {
    sessionDuration: rangeValue(targeting?.session_duration_seconds_range),
    serverUptime: {},
  },
  memoryCapacityMegabytes: rangeValue(targeting?.memory_capacity_mb_range),
  memoryUsagePercentage: rangeValue(targeting?.memory_usage_percentage_range),
  clientFrameRate: rangeValue(targeting?.agg_fps),
});

const serverTargetingValues = (
  targeting: ServerTargeting | undefined,
): Partial<DataCaptureRequestFormValues> => ({
  ...placeValues(targeting?.place_target),
  highMemorySignal: targeting?.targeting_high_memory_signal ?? false,
  memoryUsagePercentage: rangeValue(targeting?.memory_usage_percentage_range),
  serverFrameRate: rangeValue(targeting?.agg_fps),
  serverUptimeMinutes: secondsRangeToMinutes(targeting?.uptime_seconds_range),
  savedDurationSeconds: {
    sessionDuration: {},
    serverUptime: rangeValue(targeting?.uptime_seconds_range),
  },
});

/**
 * Fills the form from a saved entry, for editing. Session duration and server uptime are stored
 * in seconds and shown in minutes with one decimal place, so a value that isn't a multiple of
 * 6 seconds is rounded when the form is saved again.
 */
export const dataCaptureConfigToFormValues = (
  key: string,
  config: DataCaptureConfig,
): DataCaptureRequestFormValues => {
  const base = { ...defaultDataCaptureRequestFormValues(), key };
  const branch = getDataCaptureBranch(config);
  const numberOfCaptures = String(branch.value.max_count);
  switch (branch.branch) {
    case DataCaptureConfigBranches.ClientMicroprofiler:
      return {
        ...base,
        ...clientTargetingValues(branch.value.targeting),
        numberOfCaptures,
        surface: DataCaptureSurface.Client,
        dataType: DataCaptureDataType.MicroprofilerDump,
        clientMicroprofilerFrameCount: String(branch.value.frame_count),
      };
    case DataCaptureConfigBranches.ServerMicroprofiler:
      return {
        ...base,
        ...serverTargetingValues(branch.value.targeting),
        numberOfCaptures,
        surface: DataCaptureSurface.Server,
        dataType: DataCaptureDataType.MicroprofilerDump,
        serverMicroprofilerFrameCount: String(branch.value.frame_count),
      };
    case DataCaptureConfigBranches.ClientSceneAnalysis:
      return {
        ...base,
        ...clientTargetingValues(branch.value.targeting),
        numberOfCaptures,
        surface: DataCaptureSurface.Client,
        dataType: DataCaptureDataType.SceneAnalysis,
        clientSceneQueries: branch.value.queries.map(
          (query) => CONFIG_TO_CLIENT_SCENE_QUERY[query],
        ),
      };
    // `default` keeps every path returning, and the case names the branch it stands for.
    case DataCaptureConfigBranches.ServerSceneAnalysis:
    default:
      return {
        ...base,
        ...serverTargetingValues(branch.value.targeting),
        numberOfCaptures,
        surface: DataCaptureSurface.Server,
        dataType: DataCaptureDataType.SceneAnalysis,
        serverSceneQueries: branch.value.queries.map(
          (query) => CONFIG_TO_SERVER_SCENE_QUERY[query],
        ),
      };
  }
};
