import { z } from 'zod';
import { DataSource } from '@rbx/client-analytics-data-capture-management-api/v1';
import {
  ClientSessionDumpType,
  ClientSessionSceneAnalysisQuery,
  ClientSessionSceneAnalysisUnit,
  type ClientSessionDumpRange,
  type ClientSessionMicroprofilerFrame,
  type ClientSessionSceneAnalysisDump,
  type ClientSessionSceneAnalysisNode,
} from '../types/ClientSessionDump';
import { MILLISECONDS_PER_SECOND } from './clientSessionFormatters';

const BYTES_PER_MEGABYTE = 1024 * 1024;

const SUPPORTED_SCENE_ANALYSIS_QUERIES: ReadonlySet<string> = new Set(
  Object.values(ClientSessionSceneAnalysisQuery),
);

export const isSupportedSceneAnalysisQuery = (
  query: string,
): query is ClientSessionSceneAnalysisQuery => SUPPORTED_SCENE_ANALYSIS_QUERIES.has(query);

const RawCaptureSchema = z.object({
  captureId: z.string(),
  dataSource: z.string(),
  collectedAt: z.union([z.date(), z.string()]),
  microProfiler: z
    .object({
      frameCount: z.number().optional(),
      durationMs: z.number().optional(),
    })
    .nullish(),
  sceneAnalysis: z
    .object({
      // Dec 3 API shape uses singular `query`; keep `queries` fallback for pre-migration captures.
      query: z.string().nullish(),
      queries: z.array(z.string()).nullish(),
    })
    .nullish(),
});

const RawCaptureQueryResponseSchema = z.object({
  captures: z.array(RawCaptureSchema).optional(),
});

export type RawSessionCapture = z.infer<typeof RawCaptureSchema>;

const MicroprofilerFrameTimesSchema = z.object({
  cpuMs: z.array(z.number()),
  gpuMs: z.array(z.number().nullable()).optional(),
});

const SceneAnalysisNodeIdSchema = z.union([z.string(), z.number()]);

const SceneAnalysisSizedNodeSchema = z.object({
  id: SceneAnalysisNodeIdSchema,
  parentId: SceneAnalysisNodeIdSchema.nullish(),
  name: z.string(),
  size: z.number().nonnegative(),
});

const SceneAnalysisTriangleNodeSchema = z.object({
  id: SceneAnalysisNodeIdSchema,
  parentId: SceneAnalysisNodeIdSchema.nullish(),
  name: z.string(),
  triangles: z.number().nonnegative(),
});

const SceneAnalysisPayloadObjectSchema = z.record(z.string(), z.unknown());

/** Reads a downloaded JSON capture `Blob` in both browsers and jsdom. */
export const readBlobAsJson = async (blob: Blob): Promise<unknown> => {
  const text =
    typeof blob.text === 'function'
      ? await blob.text()
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.addEventListener('load', () => {
            resolve(typeof reader.result === 'string' ? reader.result : '');
          });
          reader.addEventListener('error', () => {
            reject(reader.error ?? new Error('Failed to read capture file.'));
          });
          reader.readAsText(blob);
        });
  return JSON.parse(text) as unknown;
};

const extractSupportedSceneAnalysisQuery = (
  sceneAnalysis: RawSessionCapture['sceneAnalysis'],
): ClientSessionSceneAnalysisQuery | undefined => {
  const singularQuery = sceneAnalysis?.query;
  if (typeof singularQuery === 'string' && isSupportedSceneAnalysisQuery(singularQuery)) {
    return singularQuery;
  }
  return sceneAnalysis?.queries?.find(isSupportedSceneAnalysisQuery);
};

/**
 * Converts Read API captures into second-level timeline ranges, ordered chronologically.
 * MicroProfiler captures span their recorded duration (at least one second); Scene Analysis
 * captures are point-in-time snapshots given a one-second slot and validated against the known
 * `ClientSessionSceneAnalysisQuery` enum so unknown backend query types are ignored safely.
 */
export const toClientSessionDumpRanges = (
  captures: readonly RawSessionCapture[],
): ClientSessionDumpRange[] => {
  const ranges: ClientSessionDumpRange[] = [];

  for (const capture of captures) {
    const startTime =
      capture.collectedAt instanceof Date ? capture.collectedAt : new Date(capture.collectedAt);
    const startMs = startTime.getTime();
    if (!Number.isFinite(startMs)) {
      continue;
    }

    if (capture.dataSource === DataSource.MicroProfiler) {
      const rawDurationMs = capture.microProfiler?.durationMs;
      const durationMs =
        rawDurationMs !== undefined && Number.isFinite(rawDurationMs)
          ? Math.max(rawDurationMs, MILLISECONDS_PER_SECOND)
          : MILLISECONDS_PER_SECOND;
      ranges.push({
        captureId: capture.captureId,
        type: ClientSessionDumpType.Microprofiler,
        startTime,
        endTime: new Date(startMs + durationMs),
      });
    } else if (capture.dataSource === DataSource.SceneAnalysis) {
      const sceneAnalysisQuery = extractSupportedSceneAnalysisQuery(capture.sceneAnalysis);
      if (sceneAnalysisQuery === undefined) {
        continue;
      }
      ranges.push({
        captureId: capture.captureId,
        type: ClientSessionDumpType.Memory,
        startTime,
        endTime: new Date(startMs + MILLISECONDS_PER_SECOND),
        sceneAnalysisQuery,
      });
    }
  }

  return ranges.sort(
    (a, b) =>
      a.startTime.getTime() - b.startTime.getTime() || a.captureId.localeCompare(b.captureId),
  );
};

/** Validates a raw `captures:query` JSON response and maps its captures to timeline ranges. */
export const parseCaptureQueryResponse = (payload: unknown): ClientSessionDumpRange[] => {
  const { captures } = RawCaptureQueryResponseSchema.parse(payload);
  return toClientSessionDumpRanges(captures ?? []);
};

/** Parses a MicroProfiler `FrameTimes` JSON payload into 1-based frames. */
export const parseMicroprofilerFrameTimes = (
  payload: unknown,
): ClientSessionMicroprofilerFrame[] => {
  const { cpuMs, gpuMs } = MicroprofilerFrameTimesSchema.parse(payload);
  return cpuMs.map((cpuMilliseconds, index) => ({
    frameNumber: index + 1,
    cpuMilliseconds,
    gpuMilliseconds: gpuMs?.[index] ?? null,
  }));
};

const SCENE_ANALYSIS_UNIT_BY_QUERY: Readonly<
  Record<ClientSessionSceneAnalysisQuery, ClientSessionSceneAnalysisUnit>
> = {
  [ClientSessionSceneAnalysisQuery.AudioMemory]: ClientSessionSceneAnalysisUnit.Megabytes,
  [ClientSessionSceneAnalysisQuery.AnimationMemory]: ClientSessionSceneAnalysisUnit.Megabytes,
  [ClientSessionSceneAnalysisQuery.ScriptMemory]: ClientSessionSceneAnalysisUnit.Megabytes,
  [ClientSessionSceneAnalysisQuery.InstanceComposition]: ClientSessionSceneAnalysisUnit.Instances,
  [ClientSessionSceneAnalysisQuery.UnparentedInstances]: ClientSessionSceneAnalysisUnit.Instances,
  [ClientSessionSceneAnalysisQuery.TriangleComposition]: ClientSessionSceneAnalysisUnit.Triangles,
};

/**
 * Parses the tree for `query` from a Scene Analysis `Full` JSON payload. Supports both the
 * single-query top-level array format (`read-api.md §4.3`) and the earlier `{ [query]: [...] }`
 * object wrapper so captures from before and after the backend change both render.
 */
export const parseSceneAnalysisDump = (
  payload: unknown,
  query: ClientSessionSceneAnalysisQuery,
): ClientSessionSceneAnalysisDump => {
  const unit = SCENE_ANALYSIS_UNIT_BY_QUERY[query];
  const rawNodes = Array.isArray(payload)
    ? payload
    : SceneAnalysisPayloadObjectSchema.parse(payload)[query];
  if (!Array.isArray(rawNodes)) {
    return { query, unit, nodes: [] };
  }

  const parsedNodes: ClientSessionSceneAnalysisNode[] = [];

  for (const rawNode of rawNodes) {
    const parsed =
      query === ClientSessionSceneAnalysisQuery.TriangleComposition
        ? SceneAnalysisTriangleNodeSchema.safeParse(rawNode)
        : SceneAnalysisSizedNodeSchema.safeParse(rawNode);
    if (!parsed.success) {
      continue;
    }

    const id = `${query}:${String(parsed.data.id)}`;
    const parentId =
      parsed.data.parentId == null ? undefined : `${query}:${String(parsed.data.parentId)}`;
    const rawValue = 'triangles' in parsed.data ? parsed.data.triangles : parsed.data.size;
    const value =
      unit === ClientSessionSceneAnalysisUnit.Megabytes ? rawValue / BYTES_PER_MEGABYTE : rawValue;

    parsedNodes.push({ id, name: parsed.data.name, value, parentId });
  }

  return { query, unit, nodes: parsedNodes };
};

/** Zero-area nodes cannot be drawn, but they and their parent links still belong in the export. */
export const getSceneAnalysisDisplayNodes = (
  captureNodes: readonly ClientSessionSceneAnalysisNode[],
) => {
  const visible = captureNodes.filter(({ value }) => value > 0);
  const keptIds = new Set(visible.map(({ id }) => id));
  return visible.map((node) =>
    node.parentId !== undefined && keptIds.has(node.parentId)
      ? node
      : { id: node.id, name: node.name, value: node.value },
  );
};
