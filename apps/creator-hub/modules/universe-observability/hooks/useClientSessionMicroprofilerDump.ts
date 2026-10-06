import { useMemo } from 'react';
import type {
  ClientSessionDumpResult,
  ClientSessionMicroprofilerFrame,
} from '../types/ClientSessionDump';
import { getMockMicroprofilerFrames } from '../utils/mockClientSessionDumps';
import useClientSessionDumpSecond from './useClientSessionDumpSecond';

type UseClientSessionMicroprofilerDumpParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

// TODO: Query the session's MicroProfiler dump for `secondStartMs` once its endpoint is available.
// `secondStartMs` changes on every second a scrubber drag passes through, so keep the previous
// dump on screen while the next loads (`placeholderData: keepPreviousData`) rather than flashing
// the loading state, and throttle the query key if per-second requests prove too heavy.
const useClientSessionMicroprofilerDump = ({
  universeId,
  sessionId,
}: UseClientSessionMicroprofilerDumpParams): ClientSessionDumpResult<
  readonly ClientSessionMicroprofilerFrame[]
> => {
  const { secondStartMs, isError, isPending } = useClientSessionDumpSecond({
    universeId,
    sessionId,
  });
  const data = useMemo(
    () => (secondStartMs === undefined ? undefined : getMockMicroprofilerFrames(secondStartMs)),
    [secondStartMs],
  );

  return { data, secondStartMs, isError, isPending };
};

export default useClientSessionMicroprofilerDump;
