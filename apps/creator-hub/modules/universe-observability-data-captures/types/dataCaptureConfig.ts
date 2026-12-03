import { z } from 'zod';
import {
  DataCaptureSurface,
  type DataCaptureSurface as DataCaptureSurfaceValue,
} from './dataCaptureRequestFormValues';

export const UINT32_MAX = 4_294_967_295;

const uint32Schema = z.int().nonnegative().max(UINT32_MAX);

const atLeastOneBound = (range: { min?: number; max?: number }): boolean =>
  range.min !== undefined || range.max !== undefined;

const boundsInOrder = (range: { min?: number; max?: number }): boolean =>
  range.min === undefined || range.max === undefined || range.min <= range.max;

const uniqueItems = (items: readonly unknown[]): boolean => new Set(items).size === items.length;

/** Inclusive whole-number range. A present range sets at least one bound, and min is at most max. */
export const UInt32RangeSchema = z
  .object({
    min: uint32Schema.optional(),
    max: uint32Schema.optional(),
  })
  .strict()
  .refine(atLeastOneBound)
  .refine(boundsInOrder);
export type UInt32Range = z.infer<typeof UInt32RangeSchema>;

/** Inclusive 0–100 range. Fractional bounds are allowed. */
export const PercentageRangeSchema = z
  .object({
    min: z.number().min(0).max(100).optional(),
    max: z.number().min(0).max(100).optional(),
  })
  .strict()
  .refine(atLeastOneBound)
  .refine(boundsInOrder);
export type PercentageRange = z.infer<typeof PercentageRangeSchema>;

// An int64 is a JSON number in the draft entry: the config validator reads the entry as a plain
// struct and rejects a string ("'place_id' must be a number."). Proto JSON would write a string,
// and a published entry or fixture may hold one, so both are read. Output is always a number.
// `z.int()` only accepts a safe integer, so an id too large for a double is rejected, not rounded.
const int64Schema = z
  .union([z.string().regex(/^-?\d+$/), z.number()])
  .transform(Number)
  .pipe(z.int());

export const PlaceTargetSchema = z
  .object({
    place_id: int64Schema,
    place_version: z.array(int64Schema).optional(),
  })
  .strict()
  .refine((target) => target.place_version === undefined || uniqueItems(target.place_version));
export type PlaceTarget = z.infer<typeof PlaceTargetSchema>;

export const SceneQuery = {
  ScriptMemory: 'SCENE_QUERY_SCRIPT_MEMORY',
  InstanceComposition: 'SCENE_QUERY_INSTANCE_COMPOSITION',
  UnparentedInstances: 'SCENE_QUERY_UNPARENTED_INSTANCES',
  AnimationMemory: 'SCENE_QUERY_ANIMATION_MEMORY',
  AudioMemory: 'SCENE_QUERY_AUDIO_MEMORY',
  TriangleComposition: 'SCENE_QUERY_TRIANGLE_COMPOSITION',
} as const;

export type SceneQuery = (typeof SceneQuery)[keyof typeof SceneQuery];

// The config API accepts a SceneQuery as its proto enum number (1 through 6), its full
// name, or the part of its name after the last underscore (`INSTANCES`), and returns it as written.
// The numbers follow `SceneQuery` in data_capture_config.proto, and are read as the names the form
// works with.
const SCENE_QUERY_BY_NUMBER: Readonly<Record<number, SceneQuery>> = {
  1: SceneQuery.ScriptMemory,
  2: SceneQuery.InstanceComposition,
  3: SceneQuery.UnparentedInstances,
  4: SceneQuery.AnimationMemory,
  5: SceneQuery.AudioMemory,
  6: SceneQuery.TriangleComposition,
};

// Config management matches a suffix against the enum's values in number order and takes the first
// match, so `MEMORY` is the script memory query. Integer keys iterate in ascending order.
const SCENE_QUERIES_IN_ENUM_ORDER = Object.values(SCENE_QUERY_BY_NUMBER);

const sceneQueryName = (value: unknown): unknown => {
  if (typeof value === 'number') {
    return SCENE_QUERY_BY_NUMBER[value] ?? value;
  }
  if (typeof value === 'string' && !SCENE_QUERIES_IN_ENUM_ORDER.some((query) => query === value)) {
    return (
      SCENE_QUERIES_IN_ENUM_ORDER.find(
        (query) => query.slice(query.lastIndexOf('_') + 1) === value,
      ) ?? value
    );
  }
  return value;
};

/**
 * Drops fields that are explicitly `null`. Config management treats a null struct field as absent,
 * so a stored request can hold `"targeting": null` and still be valid. Arrays are left alone: a
 * null list item is not a field.
 */
export const withoutNullFields = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, field]) => field !== null)
        .map(([name, field]) => [name, withoutNullFields(field)]),
    );
  }
  return value;
};

const ClientSceneQuerySchema = z.preprocess(
  sceneQueryName,
  z.enum([
    SceneQuery.ScriptMemory,
    SceneQuery.InstanceComposition,
    SceneQuery.TriangleComposition,
    SceneQuery.AnimationMemory,
    SceneQuery.AudioMemory,
  ]),
);

const ServerSceneQuerySchema = z.preprocess(
  sceneQueryName,
  z.enum([SceneQuery.ScriptMemory, SceneQuery.InstanceComposition, SceneQuery.UnparentedInstances]),
);

const stringListSchema = z.array(z.string()).refine(uniqueItems);

const maxCountSchema = z.int().min(1).max(50);
const frameCountSchema = z.int().min(1).max(256);

export const ClientTargetingSchema = z
  .object({
    memory_capacity_mb_range: UInt32RangeSchema.optional(),
    memory_usage_percentage_range: PercentageRangeSchema.optional(),
    session_duration_seconds_range: UInt32RangeSchema.optional(),
    place_target: PlaceTargetSchema.optional(),
    platform: stringListSchema.optional(),
    operating_system: stringListSchema.optional(),
    agg_fps: UInt32RangeSchema.optional(),
  })
  .strict();
export type ClientTargeting = z.infer<typeof ClientTargetingSchema>;

export const ServerTargetingSchema = z
  .object({
    place_target: PlaceTargetSchema.optional(),
    targeting_high_memory_signal: z.boolean().optional(),
    memory_usage_percentage_range: PercentageRangeSchema.optional(),
    agg_fps: UInt32RangeSchema.optional(),
    uptime_seconds_range: UInt32RangeSchema.optional(),
  })
  .strict();
export type ServerTargeting = z.infer<typeof ServerTargetingSchema>;

// Config management checks that queries are unique as stored, so `[1, "MEMORY"]` is valid even
// though both mean script memory. Dropping the repeats after they are read as names keeps such a
// request in the list, where the form shows and saves it once.
const queriesSchema = <T extends z.ZodType>(querySchema: T) =>
  z
    .array(querySchema)
    .min(1)
    .transform((queries) => [...new Set(queries)]);

export const ClientMicroprofilerConfigSchema = z
  .object({
    max_count: maxCountSchema,
    frame_count: frameCountSchema,
    targeting: ClientTargetingSchema.optional(),
  })
  .strict();

export const ServerMicroprofilerConfigSchema = z
  .object({
    max_count: maxCountSchema,
    frame_count: frameCountSchema,
    targeting: ServerTargetingSchema.optional(),
  })
  .strict();

export const ClientSceneAnalysisConfigSchema = z
  .object({
    max_count: maxCountSchema,
    queries: queriesSchema(ClientSceneQuerySchema),
    targeting: ClientTargetingSchema.optional(),
  })
  .strict();

export const ServerSceneAnalysisConfigSchema = z
  .object({
    max_count: maxCountSchema,
    queries: queriesSchema(ServerSceneQuerySchema),
    targeting: ServerTargetingSchema.optional(),
  })
  .strict();

export const DataCaptureConfigBranches = {
  ClientMicroprofiler: 'client_microprofiler',
  ServerMicroprofiler: 'server_microprofiler',
  ClientSceneAnalysis: 'client_scene_analysis',
  ServerSceneAnalysis: 'server_scene_analysis',
} as const;

export type DataCaptureConfigBranch =
  (typeof DataCaptureConfigBranches)[keyof typeof DataCaptureConfigBranches];

/** Exactly one proto branch. A second branch is an unknown key and fails. */
export const DataCaptureConfigSchema = z.union([
  z.object({ client_microprofiler: ClientMicroprofilerConfigSchema }).strict(),
  z.object({ server_microprofiler: ServerMicroprofilerConfigSchema }).strict(),
  z.object({ client_scene_analysis: ClientSceneAnalysisConfigSchema }).strict(),
  z.object({ server_scene_analysis: ServerSceneAnalysisConfigSchema }).strict(),
]);
export type DataCaptureConfig = z.infer<typeof DataCaptureConfigSchema>;

export type DataCaptureBranchValue =
  | {
      branch: typeof DataCaptureConfigBranches.ClientMicroprofiler;
      value: z.infer<typeof ClientMicroprofilerConfigSchema>;
    }
  | {
      branch: typeof DataCaptureConfigBranches.ServerMicroprofiler;
      value: z.infer<typeof ServerMicroprofilerConfigSchema>;
    }
  | {
      branch: typeof DataCaptureConfigBranches.ClientSceneAnalysis;
      value: z.infer<typeof ClientSceneAnalysisConfigSchema>;
    }
  | {
      branch: typeof DataCaptureConfigBranches.ServerSceneAnalysis;
      value: z.infer<typeof ServerSceneAnalysisConfigSchema>;
    };

export const getDataCaptureBranch = (config: DataCaptureConfig): DataCaptureBranchValue => {
  if (DataCaptureConfigBranches.ClientMicroprofiler in config) {
    return {
      branch: DataCaptureConfigBranches.ClientMicroprofiler,
      value: config.client_microprofiler,
    };
  }
  if (DataCaptureConfigBranches.ServerMicroprofiler in config) {
    return {
      branch: DataCaptureConfigBranches.ServerMicroprofiler,
      value: config.server_microprofiler,
    };
  }
  if (DataCaptureConfigBranches.ClientSceneAnalysis in config) {
    return {
      branch: DataCaptureConfigBranches.ClientSceneAnalysis,
      value: config.client_scene_analysis,
    };
  }
  return {
    branch: DataCaptureConfigBranches.ServerSceneAnalysis,
    value: config.server_scene_analysis,
  };
};

export const dataCaptureSurfaceForConfig = (config: DataCaptureConfig): DataCaptureSurfaceValue => {
  const { branch } = getDataCaptureBranch(config);
  return branch === DataCaptureConfigBranches.ClientMicroprofiler ||
    branch === DataCaptureConfigBranches.ClientSceneAnalysis
    ? DataCaptureSurface.Client
    : DataCaptureSurface.Server;
};
