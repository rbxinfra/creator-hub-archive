import {
  DataCaptureConfigBranches,
  getDataCaptureBranch,
  type DataCaptureConfig,
  type SceneQuery,
  type UInt32Range,
} from '../types/dataCaptureConfig';

export type DataCaptureDisplayLabels = {
  client: string;
  server: string;
  microprofiler: string;
  sceneAnalysis: string;
  frameCount: (frameCount: number) => string;
  placeVersion: (version: string) => string;
  sceneQueries: Record<
    Extract<
      SceneQuery,
      | 'SCENE_QUERY_SCRIPT_MEMORY'
      | 'SCENE_QUERY_INSTANCE_COMPOSITION'
      | 'SCENE_QUERY_TRIANGLE_COMPOSITION'
      | 'SCENE_QUERY_ANIMATION_MEMORY'
      | 'SCENE_QUERY_AUDIO_MEMORY'
      | 'SCENE_QUERY_UNPARENTED_INSTANCES'
    >,
    string
  >;
  sessionDuration: string;
  memoryCapacity: string;
  memoryUsage: string;
  clientFrameRate: string;
  serverFrameRate: string;
  serverUptime: string;
  highMemorySignal: string;
  minutes: string;
  megabytes: string;
};

const formatAmount = (value: number): string => {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

const withUnit = (value: string, unit: string): string => {
  if (unit === '') {
    return value;
  }
  if (unit === '%') {
    return `${value}%`;
  }
  return `${value} ${unit}`;
};

const formatMinutes = (seconds: number): string => formatAmount(seconds / 60);

const formatRange = (
  name: string,
  range: { min?: number; max?: number },
  formatBound: (bound: number) => string,
  unit: string,
): string => {
  const min = range.min === undefined ? undefined : withUnit(formatBound(range.min), unit);
  const max = range.max === undefined ? undefined : withUnit(formatBound(range.max), unit);
  if (min !== undefined && max !== undefined) {
    return `${min} <= ${name} <= ${max}`;
  }
  if (min !== undefined) {
    return `${name} >= ${min}`;
  }
  return `${name} <= ${max}`;
};

const formatWholeRange = (name: string, range: UInt32Range): string =>
  formatRange(name, range, (bound) => String(bound), '');

export const formatDataCaptureDataLabel = (
  config: DataCaptureConfig,
  labels: DataCaptureDisplayLabels,
): string => {
  const { branch, value } = getDataCaptureBranch(config);
  const surface =
    branch === DataCaptureConfigBranches.ClientMicroprofiler ||
    branch === DataCaptureConfigBranches.ClientSceneAnalysis
      ? labels.client
      : labels.server;
  if (
    branch === DataCaptureConfigBranches.ClientMicroprofiler ||
    branch === DataCaptureConfigBranches.ServerMicroprofiler
  ) {
    return `${surface} · ${labels.microprofiler} · ${labels.frameCount(value.frame_count)}`;
  }
  const queryNames = value.queries.map((query) => labels.sceneQueries[query]).join(', ');
  return `${surface} · ${labels.sceneAnalysis} · ${queryNames}`;
};

/** The place constraint, rendered as its own row: name over id, version to the right. */
export type DataCaptureTargetingPlace = {
  placeName: string | undefined;
  placeId: string;
  /** Versions joined for display, with no surrounding parentheses. Absent when none are set. */
  versionLabel: string | undefined;
};

export type DataCaptureTargetingSummary = {
  place: DataCaptureTargetingPlace | undefined;
  lines: string[];
};

export const formatDataCaptureTargetingLines = (
  config: DataCaptureConfig,
  labels: DataCaptureDisplayLabels,
  resolvePlaceName: (placeId: string) => string | undefined,
  resolvePlatform: (value: string) => string = (value) => value,
  resolveOperatingSystem: (value: string) => string = (value) => value,
): DataCaptureTargetingSummary => {
  const { branch, value } = getDataCaptureBranch(config);
  const isClient =
    branch === DataCaptureConfigBranches.ClientMicroprofiler ||
    branch === DataCaptureConfigBranches.ClientSceneAnalysis;
  const targeting = value.targeting;
  if (!targeting) {
    return { place: undefined, lines: [] };
  }
  const lines: string[] = [];
  const { place_target: placeTarget } = targeting;
  const place = placeTarget
    ? {
        placeId: String(placeTarget.place_id),
        placeName: resolvePlaceName(String(placeTarget.place_id)),
        versionLabel:
          placeTarget.place_version === undefined || placeTarget.place_version.length === 0
            ? undefined
            : placeTarget.place_version
                .map((version) => labels.placeVersion(String(version)))
                .join(', '),
      }
    : undefined;
  if ('platform' in targeting && targeting.platform && targeting.platform.length > 0) {
    lines.push(targeting.platform.map((platform) => resolvePlatform(platform)).join(', '));
  }
  if (
    'operating_system' in targeting &&
    targeting.operating_system &&
    targeting.operating_system.length > 0
  ) {
    lines.push(
      targeting.operating_system
        .map((operatingSystem) => resolveOperatingSystem(operatingSystem))
        .join(', '),
    );
  }
  if ('session_duration_seconds_range' in targeting && targeting.session_duration_seconds_range) {
    lines.push(
      formatRange(
        labels.sessionDuration,
        targeting.session_duration_seconds_range,
        formatMinutes,
        labels.minutes,
      ),
    );
  }
  if ('memory_capacity_mb_range' in targeting && targeting.memory_capacity_mb_range) {
    lines.push(
      formatRange(
        labels.memoryCapacity,
        targeting.memory_capacity_mb_range,
        (bound) => String(bound),
        labels.megabytes,
      ),
    );
  }
  if (targeting.memory_usage_percentage_range) {
    lines.push(
      formatRange(labels.memoryUsage, targeting.memory_usage_percentage_range, formatAmount, '%'),
    );
  }
  if (targeting.agg_fps) {
    lines.push(
      formatWholeRange(
        isClient ? labels.clientFrameRate : labels.serverFrameRate,
        targeting.agg_fps,
      ),
    );
  }
  if ('uptime_seconds_range' in targeting && targeting.uptime_seconds_range) {
    lines.push(
      formatRange(
        labels.serverUptime,
        targeting.uptime_seconds_range,
        formatMinutes,
        labels.minutes,
      ),
    );
  }
  if ('targeting_high_memory_signal' in targeting && targeting.targeting_high_memory_signal) {
    lines.push(labels.highMemorySignal);
  }
  return { place, lines };
};
