import { useMemo } from 'react';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';
import useClientSessionMetadata from './useClientSessionMetadata';
import useServerJobTimelineBounds, {
  type ServerJobTimelineBounds,
} from './useServerJobTimelineBounds';

// A session that just started has no span to scrub over yet, and an axis whose ends meet leaves
// the scrubber without anywhere to travel.
const MINIMUM_TIMELINE_SPAN_MS = MILLISECONDS_PER_MINUTE;

type UseClientSessionTimelineBoundsParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly side: SessionDetailsSide;
  readonly jobId?: string;
};

/**
 * The stretch of time a client session's timeline spans, shared by the timeline and its controls.
 * The client side spans the session itself; the server side spans the lifetime of the game server
 * the session ran on, which usually began before the session and outlived it.
 *
 * Anything still running has no end yet, so its timeline runs up to the moment its data was read.
 * Reading the clock during render would instead move the axis on every re-render, and each move
 * costs the chart a full `chart.update`.
 */
const useClientSessionTimelineBounds = ({
  universeId,
  sessionId,
  side,
  jobId,
}: UseClientSessionTimelineBoundsParams): ServerJobTimelineBounds => {
  const isServer = side === SessionDetailsSide.Server;
  const metadataQuery = useClientSessionMetadata({ universeId, sessionId });
  const { data: metadata, dataUpdatedAt: metadataUpdatedAt } = metadataQuery;
  const sessionBounds = useMemo<[number, number] | undefined>(() => {
    if (!metadata) {
      return undefined;
    }
    const start = metadata.startedTime.getTime();
    const end =
      metadata.durationMilliseconds == null
        ? metadataUpdatedAt
        : start + metadata.durationMilliseconds;
    return [start, Math.max(end, start + MINIMUM_TIMELINE_SPAN_MS)];
  }, [metadata, metadataUpdatedAt]);
  const server = useServerJobTimelineBounds({
    universeId: isServer ? universeId : undefined,
    jobId,
    sessionId: isServer ? sessionId : undefined,
    sessionBounds,
  });
  const bounds = isServer ? server.bounds : sessionBounds;
  const sessionStartMs = metadata?.startedTime.getTime();
  const openingTimestampMs = useMemo(() => {
    if (!bounds) {
      return undefined;
    }
    const [start, end] = bounds;
    return sessionStartMs === undefined ? start : Math.min(Math.max(sessionStartMs, start), end);
  }, [bounds, sessionStartMs]);

  return isServer
    ? { ...server, openingTimestampMs }
    : {
        bounds,
        openingTimestampMs,
        isError: metadataQuery.isError,
        isPending: metadataQuery.isPending,
      };
};

export default useClientSessionTimelineBounds;
