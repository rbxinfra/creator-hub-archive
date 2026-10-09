import { useMemo } from 'react';
import type { ClientSessionDumpRange } from '../types/ClientSessionDump';
import { getMockClientSessionDumpRanges } from '../utils/mockClientSessionDumps';
import useClientSessionMetadata from './useClientSessionMetadata';

type UseClientSessionDumpRangesParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

type ClientSessionDumpRangesResult = {
  readonly data: readonly ClientSessionDumpRange[] | undefined;
  readonly isPending: boolean;
  readonly isError: boolean;
};

// TODO: Query the ranges the session's dumps were captured over once their endpoint is available.
const useClientSessionDumpRanges = ({
  universeId,
  sessionId,
}: UseClientSessionDumpRangesParams): ClientSessionDumpRangesResult => {
  const {
    data: metadata,
    dataUpdatedAt,
    isError,
    isPending,
  } = useClientSessionMetadata({ universeId, sessionId });

  const data = useMemo(() => {
    if (!metadata) {
      return undefined;
    }

    const sessionStartMs = metadata.startedTime.getTime();
    // A session still in progress reports no duration, so its dumps run up to the moment the
    // metadata was read, matching where the timeline ends.
    const sessionEndMs =
      metadata.durationMilliseconds == null
        ? dataUpdatedAt
        : sessionStartMs + metadata.durationMilliseconds;
    return getMockClientSessionDumpRanges({ sessionStartMs, sessionEndMs });
  }, [dataUpdatedAt, metadata]);

  return { data, isError, isPending: !isError && isPending };
};

export default useClientSessionDumpRanges;
