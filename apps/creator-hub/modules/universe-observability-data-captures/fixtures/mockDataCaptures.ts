import {
  CaptureDataSource,
  CaptureResourceType,
  CaptureSceneQuery,
  CaptureServerType,
  CaptureSurface,
  CaptureTrigger,
  type CaptureObject,
} from '../types/dataCapture';

const HOUR_MS = 3_600_000;

const hoursAgo = (hours: number): Date => new Date(Date.now() - hours * HOUR_MS);

/**
 * Captures produced by the requests in `mockDataCaptureRepository`.
 * Counts match `collectedCount`, and each row stays inside that request's targeting.
 * `queryCaptures` stamps `resourceId` with the universe being viewed.
 */
export const mockDataCaptures: readonly CaptureObject[] = [
  {
    captureId: '11111111-1111-4111-8111-111111111111',
    resourceType: CaptureResourceType.Universe,
    resourceId: '123',
    dataSource: CaptureDataSource.MicroProfiler,
    captureTrigger: CaptureTrigger.Targeted,
    captureRequestKey: 'client-hitch',
    surface: CaptureSurface.Client,
    placeId: 1818,
    placeVersion: 12,
    jobId: 'job-client-1',
    sessionId: 'session-client-1',
    engineVersion: '0.655.0.6551001',
    collectedAt: hoursAgo(2),
    microProfiler: { frameCount: 64, durationMs: 2000 },
    clientMetadata: {
      memoryCapacityMb: 4096,
      memoryUsagePercentage: 72,
      sessionDurationSeconds: 600,
      platform: 'Phone',
      operatingSystem: 'iOS',
      aggFps: 24,
    },
  },
  {
    captureId: '22222222-2222-4222-8222-222222222222',
    resourceType: CaptureResourceType.Universe,
    resourceId: '123',
    dataSource: CaptureDataSource.MicroProfiler,
    captureTrigger: CaptureTrigger.Targeted,
    captureRequestKey: 'client-hitch',
    surface: CaptureSurface.Client,
    placeId: 1818,
    placeVersion: 12,
    jobId: 'job-client-2',
    sessionId: 'session-client-2',
    engineVersion: '0.654.0.6541001',
    collectedAt: hoursAgo(5),
    microProfiler: { frameCount: 64, durationMs: 2000 },
    clientMetadata: {
      memoryCapacityMb: 8192,
      memoryUsagePercentage: 40,
      sessionDurationSeconds: 300,
      platform: 'Computer',
      operatingSystem: 'Windows',
      aggFps: 55,
    },
  },
  {
    captureId: '33333333-3333-4333-8333-333333333333',
    resourceType: CaptureResourceType.Universe,
    resourceId: '123',
    dataSource: CaptureDataSource.SceneAnalysis,
    captureTrigger: CaptureTrigger.Targeted,
    captureRequestKey: 'server-scene',
    surface: CaptureSurface.Server,
    placeId: 1818,
    placeVersion: 12,
    jobId: 'job-server-1',
    engineVersion: '0.655.0.6551001',
    collectedAt: hoursAgo(1),
    sceneAnalysis: {
      queries: [CaptureSceneQuery.ScriptMemory, CaptureSceneQuery.UnparentedInstances],
    },
    serverMetadata: {
      serverType: CaptureServerType.Public,
      memoryUsagePercentage: 88,
      aggFps: 18,
      targetingHighMemorySignal: true,
      uptimeSeconds: 3600,
    },
  },
  {
    captureId: '44444444-4444-4444-8444-444444444444',
    resourceType: CaptureResourceType.Universe,
    resourceId: '123',
    dataSource: CaptureDataSource.SceneAnalysis,
    captureTrigger: CaptureTrigger.Targeted,
    captureRequestKey: 'server-scene',
    surface: CaptureSurface.Server,
    placeId: 1818,
    placeVersion: 12,
    jobId: 'job-server-2',
    engineVersion: '0.640.0.6401001',
    collectedAt: hoursAgo(8),
    sceneAnalysis: {
      queries: [CaptureSceneQuery.ScriptMemory, CaptureSceneQuery.UnparentedInstances],
    },
    serverMetadata: {
      serverType: CaptureServerType.Private,
      memoryUsagePercentage: 70,
      aggFps: 12,
      targetingHighMemorySignal: true,
      uptimeSeconds: 7200,
    },
  },
  {
    captureId: '55555555-5555-4555-8555-555555555555',
    resourceType: CaptureResourceType.Universe,
    resourceId: '123',
    dataSource: CaptureDataSource.SceneAnalysis,
    captureTrigger: CaptureTrigger.Targeted,
    captureRequestKey: 'server-scene',
    surface: CaptureSurface.Server,
    placeId: 1818,
    placeVersion: 12,
    jobId: 'job-server-3',
    engineVersion: '0.654.0.6541001',
    collectedAt: hoursAgo(4),
    sceneAnalysis: {
      queries: [CaptureSceneQuery.ScriptMemory, CaptureSceneQuery.UnparentedInstances],
    },
    serverMetadata: {
      serverType: CaptureServerType.Public,
      memoryUsagePercentage: 55,
      aggFps: 30,
      targetingHighMemorySignal: true,
      uptimeSeconds: 900,
    },
  },
  {
    captureId: '66666666-6666-4666-8666-666666666666',
    resourceType: CaptureResourceType.Universe,
    resourceId: '123',
    dataSource: CaptureDataSource.SceneAnalysis,
    captureTrigger: CaptureTrigger.Targeted,
    captureRequestKey: 'server-scene',
    surface: CaptureSurface.Server,
    placeId: 1818,
    placeVersion: 12,
    jobId: 'job-server-4',
    engineVersion: '0.655.0.6551001',
    collectedAt: hoursAgo(6),
    sceneAnalysis: {
      queries: [CaptureSceneQuery.ScriptMemory, CaptureSceneQuery.UnparentedInstances],
    },
    serverMetadata: {
      serverType: CaptureServerType.TeamTest,
      memoryUsagePercentage: 90,
      aggFps: 25,
      targetingHighMemorySignal: true,
      uptimeSeconds: 1800,
    },
  },
];

/** Engine versions on the sample captures, newest first. */
export const mockEngineVersions: readonly string[] = [
  ...new Set(
    mockDataCaptures.flatMap((capture) =>
      capture.engineVersion === undefined ? [] : [capture.engineVersion],
    ),
  ),
].sort((left, right) => right.localeCompare(left, undefined, { numeric: true }));
