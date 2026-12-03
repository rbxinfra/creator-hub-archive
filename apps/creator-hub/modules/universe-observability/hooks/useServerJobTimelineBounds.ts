import { useMemo, useState } from 'react';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';
import useServerJobCaptures from './useServerJobCaptures';
import useServerJobDetails from './useServerJobDetails';

const MINIMUM_TIMELINE_SPAN_MS = MILLISECONDS_PER_MINUTE;

type UseServerJobTimelineBoundsParams = {
  readonly universeId: number | undefined;
  readonly jobId: string | undefined;
};

export type ServerJobTimelineBounds = {
  readonly bounds: [number, number] | undefined;
  readonly openingTimestampMs: number | undefined;
  readonly isError: boolean;
  readonly isPending: boolean;
};

/**
 * The stretch of time a dedicated server session page's timeline spans: from the server's
 * `createTime` through `terminationTime` (or a stable per-mount `now`, extended to include any
 * later captures, when still running). Keeping `now` fixed per mount prevents background refetches
 * (such as window focus) from shifting the axis bounds under the scrubber.
 *
 * When server metadata has aged out past server-management retention while 30-day captures still
 * exist, falls back to the span of the server's captures so they stay inspectable.
 */
const useServerJobTimelineBounds = ({
  universeId,
  jobId,
}: UseServerJobTimelineBoundsParams): ServerJobTimelineBounds => {
  const [mountedAtMs] = useState(() => Date.now());
  const {
    data: server,
    isError: isServerError,
    isPending: isServerPending,
  } = useServerJobDetails({
    universeId,
    jobId,
  });
  const { data: captures } = useServerJobCaptures({ universeId, jobId });

  const bounds = useMemo<[number, number] | undefined>(() => {
    const latestCaptureEndMs =
      captures && captures.length > 0
        ? captures.reduce(
            (latest, range) => Math.max(latest, range.endTime.getTime()),
            Number.NEGATIVE_INFINITY,
          )
        : undefined;

    if (server) {
      const start = server.createTime.getTime();
      const end =
        server.terminationTime?.getTime() ??
        (latestCaptureEndMs !== undefined
          ? Math.max(mountedAtMs, latestCaptureEndMs)
          : mountedAtMs);
      return [start, Math.max(end, start + MINIMUM_TIMELINE_SPAN_MS)];
    }
    if (isServerError && captures && captures.length > 0 && latestCaptureEndMs !== undefined) {
      const start = captures.reduce(
        (earliest, range) => Math.min(earliest, range.startTime.getTime()),
        Number.POSITIVE_INFINITY,
      );
      return [start, Math.max(latestCaptureEndMs, start + MINIMUM_TIMELINE_SPAN_MS)];
    }
    return undefined;
  }, [captures, isServerError, mountedAtMs, server]);

  const hasCaptureFallback = bounds !== undefined;

  return {
    bounds,
    openingTimestampMs: bounds?.[0],
    isError: isServerError && !hasCaptureFallback,
    isPending: !isServerError && isServerPending,
  };
};

export default useServerJobTimelineBounds;
