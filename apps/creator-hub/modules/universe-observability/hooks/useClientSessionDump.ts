import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import type {
  ClientSessionDumpRange,
  ClientSessionDumpResult,
  ClientSessionDumpType,
  ClientSessionSceneAnalysisQuery,
} from '../types/ClientSessionDump';
import { MILLISECONDS_PER_MINUTE, MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';
import useClientSessionDumpRanges from './useClientSessionDumpRanges';
import useClientSessionDumpSecond from './useClientSessionDumpSecond';
import useServerJobCaptures from './useServerJobCaptures';

// Capture downloads stream files from object storage (often multi-MB for Scene Analysis) and are
// immutable once indexed. Extending `gcTime` past React Query's 5-minute default keeps downloads
// warm across timeline scrubbing and Client/Server tab switches (which unmount client cards).
const DUMP_CACHE_GC_TIME_MS = 30 * MILLISECONDS_PER_MINUTE;

type UseClientSessionDumpParams<TData> = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly jobId?: string;
  readonly type: ClientSessionDumpType;
  readonly fetchDump: (capture: ClientSessionDumpRange, signal: AbortSignal) => Promise<TData>;
};

const getClientSessionDumpQueryKey = ({
  universeId,
  type,
  captureId,
  sceneAnalysisQuery,
}: {
  readonly universeId: number | undefined;
  readonly type: ClientSessionDumpType;
  readonly captureId: string | undefined;
  readonly sceneAnalysisQuery?: ClientSessionSceneAnalysisQuery;
}) =>
  [
    'universe-observability',
    'client-session-dump',
    { universeId, type, captureId, sceneAnalysisQuery },
  ] as const;

const isSecondWithinRange = (
  secondStartMs: number,
  { startTime, endTime }: ClientSessionDumpRange,
) =>
  startTime.getTime() < secondStartMs + MILLISECONDS_PER_SECOND &&
  endTime.getTime() > secondStartMs;

const getNextCapture = (
  typeRanges: readonly ClientSessionDumpRange[] | undefined,
  captureId: string | undefined,
  secondStartMs: number | undefined,
): ClientSessionDumpRange | undefined => {
  if (secondStartMs === undefined || !typeRanges?.length) {
    return undefined;
  }
  if (captureId !== undefined) {
    const currentIndex = typeRanges.findIndex((range) => range.captureId === captureId);
    return currentIndex >= 0 ? typeRanges[currentIndex + 1] : undefined;
  }
  return typeRanges.find((range) => range.startTime.getTime() >= secondStartMs);
};

/**
 * Loads the capture of `type` covering the selected second of the session.
 *
 * Performance optimizations for the slower `:download` endpoint:
 * 1. Keyed by `captureId` with `staleTime: Infinity` and 30-min `gcTime`: immutable capture files
 *    are downloaded once and reused while scrubbing within a capture or returning to it later.
 * 2. Single-capture look-ahead prefetch: warms the next upcoming capture in the background once
 *    the active capture is settled, so scrubbing or playing into it feels instant without flooding
 *    the download endpoint. Because this lives in the chart's hook, hidden cards never prefetch.
 */
const useClientSessionDump = <TData>({
  universeId,
  sessionId,
  jobId,
  type,
  fetchDump,
}: UseClientSessionDumpParams<TData>): ClientSessionDumpResult<TData> => {
  const queryClient = useQueryClient();
  const { selectedCaptureId } = useClientSessionTimeline();
  const isServerJob = jobId !== undefined;
  const dumpSecond = useClientSessionDumpSecond({ universeId, sessionId, jobId });
  const clientDumpRanges = useClientSessionDumpRanges({
    universeId: isServerJob ? undefined : universeId,
    sessionId: isServerJob ? undefined : sessionId,
  });
  const serverDumpRanges = useServerJobCaptures({
    universeId: isServerJob ? universeId : undefined,
    jobId,
  });
  const dumpRanges = isServerJob ? serverDumpRanges : clientDumpRanges;
  const { secondStartMs } = dumpSecond;
  const typeRanges = useMemo(
    () => dumpRanges.data?.filter((range) => range.type === type),
    [dumpRanges.data, type],
  );
  const matchingRanges = useMemo(
    () =>
      secondStartMs === undefined
        ? undefined
        : typeRanges?.filter((range) => isSecondWithinRange(secondStartMs, range)),
    [secondStartMs, typeRanges],
  );
  const captureRange =
    matchingRanges?.find((range) => range.captureId === selectedCaptureId) ?? matchingRanges?.[0];
  const captureId = captureRange?.captureId;
  const sceneAnalysisQuery = captureRange?.sceneAnalysisQuery;

  const query = useQuery({
    queryKey: getClientSessionDumpQueryKey({ universeId, type, captureId, sceneAnalysisQuery }),
    queryFn: ({ signal }) => {
      if (!captureRange) {
        throw new Error('A capture is required to download a client session dump.');
      }
      return fetchDump(captureRange, signal);
    },
    enabled: universeId != null && universeId > 0 && captureRange !== undefined,
    staleTime: Infinity,
    gcTime: DUMP_CACHE_GC_TIME_MS,
  });

  // Pick at most one upcoming capture along the timeline to prefetch (the capture after the
  // current one, or the first upcoming capture when sitting in a gap). Because `typeRanges` is
  // memoized, the returned range keeps a stable reference across renders.
  const nextCapture = getNextCapture(typeRanges, captureId, secondStartMs);

  // Wait until the active capture is neither loading nor errored before prefetching the next one:
  // avoids competing for bandwidth with the visible capture or piling on requests during outages.
  const shouldDeferPrefetch =
    captureId !== undefined && (query.isPending || query.isFetching || query.isError);

  useEffect(() => {
    if (universeId == null || universeId <= 0 || nextCapture === undefined || shouldDeferPrefetch) {
      return;
    }

    const nextQueryKey = getClientSessionDumpQueryKey({
      universeId,
      type,
      captureId: nextCapture.captureId,
      sceneAnalysisQuery: nextCapture.sceneAnalysisQuery,
    });
    // Skip if already cached, currently in flight, or failed in a prior background prefetch
    // (a previously cancelled pending entry can still be prefetched, and `useQuery` will still
    // retry explicitly if the user navigates to an errored capture).
    const existingState = queryClient.getQueryState(nextQueryKey);
    if (
      existingState &&
      (existingState.data !== undefined ||
        existingState.fetchStatus === 'fetching' ||
        existingState.status === 'error')
    ) {
      return;
    }

    // Shares the same query key as `useQuery`, so jumping onto `nextCapture` while the prefetch
    // is still in flight seamlessly joins the existing request instead of downloading twice.
    void queryClient.prefetchQuery({
      queryKey: nextQueryKey,
      queryFn: ({ signal }) => fetchDump(nextCapture, signal),
      staleTime: Infinity,
      gcTime: DUMP_CACHE_GC_TIME_MS,
    });
  }, [fetchDump, nextCapture, queryClient, shouldDeferPrefetch, type, universeId]);

  if (secondStartMs === undefined) {
    return {
      data: undefined,
      captureId: undefined,
      isAvailable: false,
      isError: dumpSecond.isError,
      isPending: dumpSecond.isPending,
    };
  }
  if (!dumpRanges.data) {
    return {
      data: undefined,
      captureId: undefined,
      isAvailable: false,
      isError: dumpRanges.isError,
      isPending: dumpRanges.isPending,
    };
  }
  if (!captureRange) {
    return {
      data: undefined,
      captureId: undefined,
      isAvailable: false,
      isError: false,
      isPending: false,
    };
  }
  return {
    data: query.data,
    captureId: captureRange.captureId,
    captureStartTimeMs: captureRange.startTime.getTime(),
    sceneAnalysisQuery: captureRange.sceneAnalysisQuery,
    matchingRanges,
    isAvailable: true,
    isError: query.isError,
    isPending: query.isPending,
  };
};

export default useClientSessionDump;
