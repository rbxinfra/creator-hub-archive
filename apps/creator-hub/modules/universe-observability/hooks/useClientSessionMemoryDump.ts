import { useMemo } from 'react';
import type {
  ClientSessionDumpResult,
  ClientSessionMemorySection,
} from '../types/ClientSessionDump';
import { getMockMemorySections } from '../utils/mockClientSessionDumps';
import useClientSessionDumpSecond from './useClientSessionDumpSecond';

type UseClientSessionMemoryDumpParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

// TODO: Query the session's memory dump for `secondStartMs` once its endpoint is available.
// `secondStartMs` changes on every second a scrubber drag passes through, so keep the previous
// dump on screen while the next loads (`placeholderData: keepPreviousData`) rather than flashing
// the loading state, and throttle the query key if per-second requests prove too heavy.
const useClientSessionMemoryDump = ({
  universeId,
  sessionId,
}: UseClientSessionMemoryDumpParams): ClientSessionDumpResult<
  readonly ClientSessionMemorySection[]
> => {
  const { secondStartMs, isError, isPending } = useClientSessionDumpSecond({
    universeId,
    sessionId,
  });
  const data = useMemo(
    () => (secondStartMs === undefined ? undefined : getMockMemorySections(secondStartMs)),
    [secondStartMs],
  );

  return { data, secondStartMs, isError, isPending };
};

export default useClientSessionMemoryDump;
