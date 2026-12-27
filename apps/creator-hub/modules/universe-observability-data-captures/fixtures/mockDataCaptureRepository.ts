import type { CreatorConfigsPublicApiConfigRepositoryFull } from '@modules/clients/creatorConfigsPublicApi';
import {
  DataCaptureRequestStatus,
  type DataCaptureCollectionState,
} from '../types/dataCaptureRequest';

const entryTimes = {
  lastModifiedTime: '2026-11-01T15:04:00.000Z',
  lastAccessedTime: '2026-11-01T15:04:00.000Z',
};

/**
 * Stand-in for `getConfigRepositoryFull` until the public API exposes the
 * data-capture repository. Entry values use the proto JSON field names.
 */
export const mockDataCaptureRepository = {
  entries: {
    'client-hitch': {
      ...entryTimes,
      lastModifiedTime: '2026-11-02T18:30:00.000Z',
      value: {
        client_microprofiler: {
          max_count: 10,
          frame_count: 64,
          targeting: {
            place_target: { place_id: '1818', place_version: ['12'] },
            platform: ['Phone', 'Computer'],
            operating_system: ['iOS', 'Windows'],
            session_duration_seconds_range: { min: 300, max: 600 },
            memory_capacity_mb_range: { min: 2048 },
            memory_usage_percentage_range: { max: 80 },
            agg_fps: { min: 20, max: 60 },
          },
        },
      },
    },
    'server-scene': {
      ...entryTimes,
      lastModifiedTime: '2026-10-28T09:15:00.000Z',
      value: {
        server_scene_analysis: {
          max_count: 5,
          queries: ['SCENE_QUERY_SCRIPT_MEMORY', 'SCENE_QUERY_UNPARENTED_INSTANCES'],
          targeting: {
            place_target: { place_id: '1818' },
            uptime_seconds_range: { min: 600 },
            targeting_high_memory_signal: true,
            memory_usage_percentage_range: { min: 50, max: 90 },
            agg_fps: { max: 30 },
          },
        },
      },
    },
    'server-frames': {
      ...entryTimes,
      lastModifiedTime: '2026-11-04T11:00:00.000Z',
      value: {
        server_microprofiler: {
          max_count: 8,
          frame_count: 128,
        },
      },
    },
    'broken-request': {
      ...entryTimes,
      value: {
        client_microprofiler: { max_count: 1, frame_count: 32 },
        server_microprofiler: { max_count: 1, frame_count: 32 },
      },
    },
  },
  metadata: { configVersion: 1 },
} satisfies CreatorConfigsPublicApiConfigRepositoryFull;

/** Placeholder collection state. A later API replaces this map. */
export const mockDataCaptureCollectionByKey: Record<string, DataCaptureCollectionState> = {
  'client-hitch': {
    status: DataCaptureRequestStatus.Collecting,
    collectedCount: 2,
  },
  'server-frames': {
    status: DataCaptureRequestStatus.Requested,
    collectedCount: 0,
  },
  'server-scene': {
    status: DataCaptureRequestStatus.Ready,
    collectedCount: 4,
  },
};
