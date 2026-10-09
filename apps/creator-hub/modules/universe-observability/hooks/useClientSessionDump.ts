import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import type {
  ClientSessionDumpRange,
  ClientSessionDumpResult,
  ClientSessionDumpType,
} from '../types/ClientSessionDump';
import { MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';
import useClientSessionDumpRanges from './useClientSessionDumpRanges';
import useClientSessionDumpSecond from './useClientSessionDumpSecond';

type UseClientSessionDumpParams<TData> = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly type: ClientSessionDumpType;
  readonly fetchDump: (secondStartMs: number, signal: AbortSignal) => Promise<TData>;
};

const getClientSessionDumpQueryKey = ({
  universeId,
  sessionId,
  type,
  secondStartMs,
}: {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly type: ClientSessionDumpType;
  readonly secondStartMs: number | undefined;
}) =>
  [
    'universe-observability',
    'client-session-dump',
    { universeId, sessionId, type, secondStartMs },
  ] as const;

const isSecondWithinRange = (
  secondStartMs: number,
  { startTime, endTime }: ClientSessionDumpRange,
) =>
  startTime.getTime() < secondStartMs + MILLISECONDS_PER_SECOND &&
  endTime.getTime() > secondStartMs;

/**
 * The dump of `type` for the second of the session a dump chart describes. Only seconds inside a
 * range that type was captured over have a dump to load.
 */
const useClientSessionDump = <TData>({
  universeId,
  sessionId,
  type,
  fetchDump,
}: UseClientSessionDumpParams<TData>): ClientSessionDumpResult<TData> => {
  const { isPlaying } = useClientSessionTimeline();
  const dumpSecond = useClientSessionDumpSecond({ universeId, sessionId });
  const dumpRanges = useClientSessionDumpRanges({ universeId, sessionId });
  const { secondStartMs } = dumpSecond;
  const findCaptureRange = (timestampMs: number | undefined) =>
    timestampMs === undefined
      ? undefined
      : dumpRanges.data?.find(
          (range) => range.type === type && isSecondWithinRange(timestampMs, range),
        );
  const captureRange = findCaptureRange(secondStartMs);

  // Playback moves on every second while a dump takes several to arrive, and moving the query on
  // would cancel each fetch before it lands, so nothing would ever show. While playing, stay on the
  // second being fetched until it lands, then catch up with wherever the playhead has got to, so
  // the card refreshes as fast as dumps arrive. A reader's own move is followed at once.
  const [pacedSecondMs, setPacedSecondMs] = useState(secondStartMs);
  const querySecondMs = isPlaying ? pacedSecondMs : secondStartMs;
  const queryCaptureRange = findCaptureRange(querySecondMs);

  const query = useQuery({
    queryKey: getClientSessionDumpQueryKey({
      universeId,
      sessionId,
      type,
      secondStartMs: querySecondMs,
    }),
    queryFn: async ({ signal }) => {
      if (querySecondMs === undefined) {
        throw new Error('A second of the session is required to load its dump.');
      }

      return { secondStartMs: querySecondMs, dump: await fetchDump(querySecondMs, signal) };
    },
    enabled: queryCaptureRange !== undefined,
    // Moving within a range keeps the previous dump on screen while the next loads rather than
    // flashing the loading state. A dump from another range describes a different capture, so
    // loading shows plainly instead.
    placeholderData: (previous) =>
      previous &&
      queryCaptureRange &&
      isSecondWithinRange(previous.secondStartMs, queryCaptureRange)
        ? previous
        : undefined,
  });

  if (pacedSecondMs !== secondStartMs && (!isPlaying || !query.isFetching)) {
    setPacedSecondMs(secondStartMs);
  }

  if (secondStartMs === undefined) {
    return { ...dumpSecond, data: undefined, isAvailable: false, isStale: false };
  }
  if (!dumpRanges.data) {
    return {
      data: undefined,
      secondStartMs,
      isAvailable: false,
      isStale: false,
      isError: dumpRanges.isError,
      isPending: dumpRanges.isPending,
    };
  }
  if (!captureRange) {
    return {
      data: undefined,
      secondStartMs,
      isAvailable: false,
      isStale: false,
      isError: false,
      isPending: false,
    };
  }
  return {
    data: query.data?.dump,
    secondStartMs: query.data?.secondStartMs,
    isAvailable: true,
    // Covers both an earlier second shown as placeholder data, which leaves `isPending` false, and
    // a dump playback is still catching up from.
    isStale: query.data !== undefined && query.data.secondStartMs !== secondStartMs,
    isError: query.isError,
    isPending: query.isPending,
  };
};

export default useClientSessionDump;
