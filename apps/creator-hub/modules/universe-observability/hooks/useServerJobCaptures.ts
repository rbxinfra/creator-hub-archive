import { useQuery } from '@tanstack/react-query';
import { ResourceType, Surface } from '@rbx/client-analytics-data-capture-management-api/v1';
import { captureApi } from '../clients/analyticsDataCaptureApi';
import type { ClientSessionDumpRange } from '../types/ClientSessionDump';
import { parseCaptureQueryResponse } from '../utils/clientSessionDumpParsers';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';

// Stay 1 day inside the API's 30-day maximum query window so a refetch cannot exceed 30 days
// relative to server `now` when `endTime` is omitted.
const SERVER_CAPTURE_QUERY_WINDOW_DAYS = 29;
const MILLISECONDS_PER_DAY = 24 * 60 * MILLISECONDS_PER_MINUTE;
const SERVER_CAPTURE_QUERY_WINDOW_MS = SERVER_CAPTURE_QUERY_WINDOW_DAYS * MILLISECONDS_PER_DAY;
const SERVER_CAPTURES_STALE_TIME_MS = 30_000;
const SERVER_CAPTURES_GC_TIME_MS = 30 * MILLISECONDS_PER_MINUTE;

type UseServerJobCapturesParams = {
  readonly universeId: number | undefined;
  readonly jobId: string | undefined;
};

type ParsedServerJobCaptures = {
  readonly ranges: readonly ClientSessionDumpRange[];
  readonly placeId: number | undefined;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const extractFirstCapturePlaceId = (payload: unknown): number | undefined => {
  if (!isRecord(payload) || !Array.isArray(payload.captures)) {
    return undefined;
  }
  const captures: readonly unknown[] = payload.captures;
  for (const capture of captures) {
    if (isRecord(capture) && 'placeId' in capture) {
      const candidate = Number(capture.placeId);
      if (Number.isSafeInteger(candidate) && candidate > 0) {
        return candidate;
      }
    }
  }
  return undefined;
};

const parseServerJobCaptures = (payload: unknown): ParsedServerJobCaptures => ({
  ranges: parseCaptureQueryResponse(payload),
  placeId: extractFirstCapturePlaceId(payload),
});

/**
 * Queries server-surface captures (MicroProfiler and Scene Analysis) for a game server `jobId`
 * and extracts both their timeline ranges and the server's `placeId` (when present on a capture).
 *
 * Keyed solely on `{ universeId, jobId }` so every consumer on the page (title, timeline, server
 * details, and both dump charts) shares a single `captures:query` request.
 */
const useServerJobCaptures = ({ universeId, jobId }: UseServerJobCapturesParams) => {
  const query = useQuery({
    queryKey: ['universe-observability', 'server-job-captures', { universeId, jobId }] as const,
    queryFn: async ({ signal }) => {
      if (universeId == null || !jobId) {
        throw new Error('A universe ID and job ID are required to load server captures.');
      }

      // `captures:query` has no pagination (returns up to 500 newest captures per request) and
      // defaults omitted `endTime` to server `now` (analytics-data-capture `docs/read-api.md` §3).
      // TODO: Switch back to `captureApi.captureQueryCaptures` once
      // `@rbx/client-analytics-data-capture-management-api` (> 1.0.3) preserves `sceneAnalysis.query`.
      const rawResponse = await captureApi.captureQueryCapturesRaw(
        {
          resourceType: ResourceType.Universe,
          resourceId: String(universeId),
          captureQueryRequest: {
            jobIds: [jobId],
            surfaces: [Surface.Server],
            startTime: new Date(Date.now() - SERVER_CAPTURE_QUERY_WINDOW_MS),
          },
        },
        { signal },
      );

      return (await rawResponse.raw.json()) as unknown;
    },
    enabled: universeId != null && universeId > 0 && Boolean(jobId),
    staleTime: SERVER_CAPTURES_STALE_TIME_MS,
    gcTime: SERVER_CAPTURES_GC_TIME_MS,
    select: parseServerJobCaptures,
  });

  return {
    data: query.data?.ranges,
    placeId: query.data?.placeId,
    isPending: query.isPending,
    isError: query.isError,
  };
};

export default useServerJobCaptures;
