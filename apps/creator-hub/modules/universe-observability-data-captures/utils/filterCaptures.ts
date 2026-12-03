import type {
  CaptureObject,
  CaptureQueryRequest,
  ClientMetadata,
  PercentageRangeFilter,
  RangeFilter,
  ServerMetadata,
} from '../types/dataCapture';

const matchesRange = (
  value: number | undefined,
  range: RangeFilter | PercentageRangeFilter | undefined,
): boolean => {
  if (range === undefined) {
    return true;
  }
  if (value === undefined) {
    return false;
  }
  if (range.min !== undefined && value < range.min) {
    return false;
  }
  if (range.max !== undefined && value > range.max) {
    return false;
  }
  return true;
};

const matchesList = <TValue>(
  value: TValue | undefined,
  accepted: readonly TValue[] | undefined,
): boolean => {
  if (accepted === undefined || accepted.length === 0) {
    return true;
  }
  return value !== undefined && accepted.includes(value);
};

const matchesClientMetadata = (
  metadata: ClientMetadata | undefined,
  filter: CaptureQueryRequest['clientMetadata'],
): boolean => {
  if (filter === undefined) {
    return true;
  }
  return (
    matchesRange(metadata?.memoryCapacityMb, filter.memoryCapacityMb) &&
    matchesRange(metadata?.memoryUsagePercentage, filter.memoryUsagePercentage) &&
    matchesRange(metadata?.sessionDurationSeconds, filter.sessionDurationSeconds) &&
    matchesRange(metadata?.aggFps, filter.aggFps) &&
    matchesList(metadata?.platform, filter.platforms) &&
    matchesList(metadata?.operatingSystem, filter.operatingSystems)
  );
};

const matchesServerMetadata = (
  metadata: ServerMetadata | undefined,
  filter: CaptureQueryRequest['serverMetadata'],
): boolean => {
  if (filter === undefined) {
    return true;
  }
  if (
    filter.targetingHighMemorySignal !== undefined &&
    metadata?.targetingHighMemorySignal !== filter.targetingHighMemorySignal
  ) {
    return false;
  }
  return (
    matchesList(metadata?.serverType, filter.serverTypes) &&
    matchesRange(metadata?.memoryUsagePercentage, filter.memoryUsagePercentage) &&
    matchesRange(metadata?.aggFps, filter.aggFps) &&
    matchesRange(metadata?.uptimeSeconds, filter.uptimeSeconds)
  );
};

const matchesTime = (collectedAt: Date, request: CaptureQueryRequest): boolean => {
  if (request.startTime !== undefined && collectedAt.getTime() < request.startTime.getTime()) {
    return false;
  }
  if (request.endTime !== undefined && collectedAt.getTime() > request.endTime.getTime()) {
    return false;
  }
  return true;
};

/** Fixture stand-in for the capture query: every set filter is AND, and a list matches any value. */
export const filterCaptures = (
  captures: readonly CaptureObject[],
  request: CaptureQueryRequest,
): CaptureObject[] =>
  captures
    .filter(
      (capture) =>
        matchesTime(capture.collectedAt, request) &&
        matchesList(capture.surface, request.surfaces) &&
        matchesList(capture.placeId, request.placeIds) &&
        matchesList(capture.placeVersion, request.placeVersions) &&
        matchesList(capture.engineVersion, request.engineVersions) &&
        (request.captureRequestKey === undefined ||
          capture.captureRequestKey === request.captureRequestKey) &&
        matchesClientMetadata(capture.clientMetadata, request.clientMetadata) &&
        matchesServerMetadata(capture.serverMetadata, request.serverMetadata),
    )
    .sort((left, right) => {
      const byTime = right.collectedAt.getTime() - left.collectedAt.getTime();
      if (byTime !== 0) {
        return byTime;
      }
      return right.captureId.localeCompare(left.captureId);
    });
