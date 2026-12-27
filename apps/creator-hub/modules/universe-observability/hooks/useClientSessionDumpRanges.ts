import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ResourceType } from '@rbx/client-analytics-data-capture-management-api/v1';
import { captureApi } from '../clients/analyticsDataCaptureApi';
import type { ClientSessionDumpRange } from '../types/ClientSessionDump';
import { parseCaptureQueryResponse } from '../utils/clientSessionDumpParsers';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';
import useClientSessionMetadata from './useClientSessionMetadata';

const MAX_CAPTURE_QUERY_WINDOW_DAYS = 30;
const MILLISECONDS_PER_DAY = 24 * 60 * MILLISECONDS_PER_MINUTE;
const MAX_CAPTURE_QUERY_WINDOW_MS = MAX_CAPTURE_QUERY_WINDOW_DAYS * MILLISECONDS_PER_DAY;
const SESSION_CAPTURE_WINDOW_PADDING_MS = 5 * MILLISECONDS_PER_MINUTE;

// Cache tuning for `captures:query`:
// - Completed sessions rarely gain new captures (only briefly while late uploads finish indexing),
//   so a 5-minute `staleTime` avoids redundant queries when toggling cards or switching views.
// - Active sessions can still upload new captures, so use a shorter 30-second `staleTime`.
// - A 30-minute `gcTime` (above React Query's 5-minute default) keeps the list warm across
//   Client/Server tab switches and card layout changes during an investigation session.
const COMPLETED_SESSION_CAPTURES_STALE_TIME_MS = 5 * MILLISECONDS_PER_MINUTE;
const ACTIVE_SESSION_CAPTURES_STALE_TIME_MS = 30_000;
const SESSION_CAPTURES_GC_TIME_MS = 30 * MILLISECONDS_PER_MINUTE;

type UseClientSessionDumpRangesParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

type ClientSessionDumpRangesResult = {
  readonly data: readonly ClientSessionDumpRange[] | undefined;
  readonly isPending: boolean;
  readonly isError: boolean;
};

const getClientSessionCapturesQueryKey = ({
  universeId,
  sessionId,
  startTimeMs,
  endTimeMs,
}: {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly startTimeMs: number | undefined;
  readonly endTimeMs: number | undefined;
}) =>
  [
    'universe-observability',
    'client-session-captures',
    { universeId, sessionId, startTimeMs, endTimeMs },
  ] as const;

/**
 * Queries the client captures taken during a session and maps them to timeline ranges.
 *
 * Shared by the timeline and both dump charts via the same React Query key so `captures:query`
 * only runs once per session regardless of how many cards consume it.
 */
const useClientSessionDumpRanges = ({
  universeId,
  sessionId,
}: UseClientSessionDumpRangesParams): ClientSessionDumpRangesResult => {
  const metadataQuery = useClientSessionMetadata({ universeId, sessionId });
  const { data: metadata, dataUpdatedAt } = metadataQuery;

  const queryWindow = useMemo(() => {
    if (!metadata) {
      return undefined;
    }

    const sessionStartMs = metadata.startedTime.getTime();
    const startTimeMs = sessionStartMs - SESSION_CAPTURE_WINDOW_PADDING_MS;
    const maxEndTimeMs = startTimeMs + MAX_CAPTURE_QUERY_WINDOW_MS;

    if (metadata.durationMilliseconds != null) {
      const endTimeMs = Math.min(
        sessionStartMs + metadata.durationMilliseconds + SESSION_CAPTURE_WINDOW_PADDING_MS,
        maxEndTimeMs,
      );
      return { startTimeMs, endTimeMs };
    }

    // Active session: omit `endTime` so the server defaults it to its own clock (avoiding client
    // clock skew and keeping the query key stable across metadata refetches). Only cap if the
    // session start is older than the API's 30-day maximum window.
    const endTimeMs = dataUpdatedAt > maxEndTimeMs ? maxEndTimeMs : undefined;
    return { startTimeMs, endTimeMs };
  }, [dataUpdatedAt, metadata]);

  const capturesQuery = useQuery({
    queryKey: getClientSessionCapturesQueryKey({
      universeId,
      sessionId,
      startTimeMs: queryWindow?.startTimeMs,
      endTimeMs: queryWindow?.endTimeMs,
    }),
    queryFn: async ({ signal }) => {
      if (universeId == null) {
        throw new Error('A universe ID is required to load client session captures.');
      }
      if (sessionId == null) {
        throw new Error('A session ID is required to load client session captures.');
      }
      if (!queryWindow) {
        throw new Error('A session time window is required to load client session captures.');
      }

      // TODO: Switch back to `captureApi.captureQueryCaptures` once
      // `@rbx/client-analytics-data-capture-management-api` (> 1.0.3) is republished with
      // `sceneAnalysis.query`; v1.0.3's `SceneAnalysisDetailsFromJSON` strips `.query`.
      const rawResponse = await captureApi.captureQueryCapturesRaw(
        {
          resourceType: ResourceType.Universe,
          resourceId: String(universeId),
          captureQueryRequest: {
            sessionIds: [sessionId],
            startTime: new Date(queryWindow.startTimeMs),
            ...(queryWindow.endTimeMs !== undefined && {
              endTime: new Date(queryWindow.endTimeMs),
            }),
          },
        },
        { signal },
      );

      return (await rawResponse.raw.json()) as unknown;
    },
    enabled:
      universeId != null &&
      universeId > 0 &&
      sessionId != null &&
      sessionId.length > 0 &&
      queryWindow !== undefined,
    staleTime:
      metadata?.durationMilliseconds != null
        ? COMPLETED_SESSION_CAPTURES_STALE_TIME_MS
        : ACTIVE_SESSION_CAPTURES_STALE_TIME_MS,
    gcTime: SESSION_CAPTURES_GC_TIME_MS,
    select: parseCaptureQueryResponse,
  });

  const isError = metadataQuery.isError || capturesQuery.isError;
  return {
    data: capturesQuery.data,
    isError,
    isPending: !isError && (metadataQuery.isPending || capturesQuery.isPending),
  };
};

export default useClientSessionDumpRanges;
