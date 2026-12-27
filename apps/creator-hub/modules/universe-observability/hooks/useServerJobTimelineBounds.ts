import { useMemo, useState } from 'react';
import type { ClientSessionDumpRange } from '../types/ClientSessionDump';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';
import useServerJobDetails from './useServerJobDetails';

const MINIMUM_TIMELINE_SPAN_MS = MILLISECONDS_PER_MINUTE;

type UseServerJobTimelineBoundsParams = {
  readonly universeId: number | undefined;
  readonly jobId: string | undefined;
  readonly sessionId?: string;
  readonly sessionBounds?: readonly [number, number];
};

export type ServerJobTimelineBounds = {
  readonly bounds: [number, number] | undefined;
  readonly openingTimestampMs: number | undefined;
  readonly isError: boolean;
  readonly isPending: boolean;
  readonly serverCaptureRanges?: readonly ClientSessionDumpRange[];
};

/**
 * A live standalone job uses its page-open time; the Server tab uses the server read time,
 * since its controls may have been mounted on Client long before Server was selected.
 * If the server record has expired, cover both the retained captures and the known play session
 * so a side switch never clamps a valid client selection into an unrelated capture.
 */
const useServerJobTimelineBounds = ({
  universeId,
  jobId,
  sessionId,
  sessionBounds,
}: UseServerJobTimelineBoundsParams): ServerJobTimelineBounds => {
  const [mountedAtMs] = useState(() => Date.now());
  const {
    data: server,
    dataUpdatedAt,
    captureRanges: captures,
    areCapturesPending,
    isError: isServerError,
    isPending: isServerPending,
  } = useServerJobDetails({
    universeId,
    jobId,
    sessionId,
  });

  const bounds = useMemo<[number, number] | undefined>(() => {
    const latestCaptureEndMs = captures?.reduce(
      (latest, range) => Math.max(latest, range.endTime.getTime()),
      Number.NEGATIVE_INFINITY,
    );
    if (server) {
      const start = server.createTime.getTime();
      const observedAtMs = sessionId === undefined ? mountedAtMs : dataUpdatedAt;
      const end =
        server.terminationTime?.getTime() ??
        Math.max(observedAtMs, latestCaptureEndMs ?? observedAtMs);
      return [start, Math.max(end, start + MINIMUM_TIMELINE_SPAN_MS)];
    }
    if (isServerError && captures?.length && latestCaptureEndMs !== undefined) {
      const start = captures.reduce(
        (earliest, range) => Math.min(earliest, range.startTime.getTime()),
        sessionBounds?.[0] ?? Number.POSITIVE_INFINITY,
      );
      return [
        start,
        Math.max(latestCaptureEndMs, sessionBounds?.[1] ?? start, start + MINIMUM_TIMELINE_SPAN_MS),
      ];
    }
    return undefined;
  }, [captures, dataUpdatedAt, isServerError, mountedAtMs, server, sessionBounds, sessionId]);

  const isError = isServerError && !bounds && !areCapturesPending;

  return {
    bounds,
    openingTimestampMs: bounds?.[0],
    serverCaptureRanges: captures,
    isError,
    isPending: !isError && !bounds && (isServerPending || areCapturesPending),
  };
};

export default useServerJobTimelineBounds;
