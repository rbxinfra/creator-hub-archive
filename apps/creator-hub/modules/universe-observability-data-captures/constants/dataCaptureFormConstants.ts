import { ClientSceneQuery, ServerSceneQuery } from '../types/dataCaptureRequestFormValues';

export const DataCaptureFormStep = {
  Define: 0,
  Targeting: 1,
  AddToCode: 2,
} as const;

export type DataCaptureFormStep = (typeof DataCaptureFormStep)[keyof typeof DataCaptureFormStep];

// Matches creator-configs-public-api Settings.MaxKeyLength (250).
export const MAX_DATA_CAPTURE_KEY_LENGTH = 250;

export const DATA_CAPTURE_KEY_PATTERN = /^[a-zA-Z0-9._-]{1,250}$/;

export const MIN_CAPTURE_COUNT = 1;
export const MAX_CAPTURE_COUNT = 50;
export const MIN_PLACE_VERSION = 0;
export const MIN_MEMORY_USAGE_PERCENTAGE = 0;
export const MAX_MEMORY_USAGE_PERCENTAGE = 100;

/** The frame counts the form offers. */
export const MICROPROFILER_FRAME_COUNTS = ['32', '64', '128', '256'] as const;

/**
 * The config accepts any whole frame count in this range, so an entry written elsewhere can hold
 * one the form doesn't offer. The form keeps such a value rather than blocking the edit.
 */
export const MIN_FRAME_COUNT = 1;
export const MAX_FRAME_COUNT = 256;

export const CLIENT_SCENE_QUERY_OPTIONS = [
  ClientSceneQuery.ScriptMemory,
  ClientSceneQuery.InstanceComposition,
  ClientSceneQuery.TriangleComposition,
  ClientSceneQuery.AnimationMemory,
  ClientSceneQuery.AudioMemory,
] as const;

export const SERVER_SCENE_QUERY_OPTIONS = [
  ServerSceneQuery.ScriptMemory,
  ServerSceneQuery.InstanceComposition,
  ServerSceneQuery.UnparentedInstances,
] as const;

export const DATA_CAPTURE_SNIPPET_PLACEHOLDER = '-- Data capture snippet will be added here.';

export const DIGIT_INPUT_PATTERN = /^\d*$/;
