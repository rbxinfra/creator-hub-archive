import { useMemo } from 'react';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';
import useClientSessionMetadata from './useClientSessionMetadata';
import useClientSessionServer from './useClientSessionServer';

// A session that just started has no span to scrub over yet, and an axis whose ends meet leaves
// the scrubber without anywhere to travel.
const MINIMUM_TIMELINE_SPAN_MS = MILLISECONDS_PER_MINUTE;

type UseClientSessionTimelineBoundsParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly side: SessionDetailsSide;
};

type ClientSessionTimelineBounds = {
  readonly bounds: [number, number] | undefined;
  /**
   * Where the timeline opens, and where a reset returns it: the start of the session on either
   * side. The Server side spans the whole server, but a reader came to look at one session on it.
   */
  readonly openingTimestampMs: number | undefined;
  readonly isError: boolean;
  readonly isPending: boolean;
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
}: UseClientSessionTimelineBoundsParams): ClientSessionTimelineBounds => {
  const isServer = side === SessionDetailsSide.Server;
  const metadataQuery = useClientSessionMetadata({ universeId, sessionId });
  const serverQuery = useClientSessionServer({ universeId, sessionId, isEnabled: isServer });

  const { data: metadata, dataUpdatedAt: metadataUpdatedAt } = metadataQuery;
  const { data: server, dataUpdatedAt: serverUpdatedAt } = serverQuery;
  const bounds = useMemo<[number, number] | undefined>(() => {
    let start: number;
    let end: number;
    if (isServer) {
      if (!server) {
        return undefined;
      }
      start = server.createTime.getTime();
      end = server.terminationTime?.getTime() ?? serverUpdatedAt;
    } else {
      if (!metadata) {
        return undefined;
      }
      start = metadata.startedTime.getTime();
      end =
        metadata.durationMilliseconds == null
          ? metadataUpdatedAt
          : start + metadata.durationMilliseconds;
    }
    return [start, Math.max(end, start + MINIMUM_TIMELINE_SPAN_MS)];
  }, [isServer, metadata, metadataUpdatedAt, server, serverUpdatedAt]);
  const sessionStartMs = metadata?.startedTime.getTime();
  const openingTimestampMs = useMemo(() => {
    if (!bounds) {
      return undefined;
    }
    const [start, end] = bounds;
    return sessionStartMs === undefined ? start : Math.min(Math.max(sessionStartMs, start), end);
  }, [bounds, sessionStartMs]);

  // The server lookup waits on the session's metadata for its place and job, so a metadata failure
  // also fails the server side rather than leaving it pending.
  return isServer
    ? {
        bounds,
        openingTimestampMs,
        isError: metadataQuery.isError || serverQuery.isError,
        isPending: !metadataQuery.isError && serverQuery.isPending,
      }
    : {
        bounds,
        openingTimestampMs,
        isError: metadataQuery.isError,
        isPending: metadataQuery.isPending,
      };
};

export default useClientSessionTimelineBounds;
