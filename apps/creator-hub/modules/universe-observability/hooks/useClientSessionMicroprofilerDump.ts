import {
  ClientSessionDumpType,
  type ClientSessionDumpResult,
  type ClientSessionMicroprofilerFrame,
} from '../types/ClientSessionDump';
import { fetchMockMicroprofilerFrames } from '../utils/mockClientSessionDumps';
import useClientSessionDump from './useClientSessionDump';

type UseClientSessionMicroprofilerDumpParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

// TODO: Query the session's MicroProfiler dump endpoint once it is available.
const useClientSessionMicroprofilerDump = ({
  universeId,
  sessionId,
}: UseClientSessionMicroprofilerDumpParams): ClientSessionDumpResult<
  readonly ClientSessionMicroprofilerFrame[]
> =>
  useClientSessionDump({
    universeId,
    sessionId,
    type: ClientSessionDumpType.Microprofiler,
    fetchDump: fetchMockMicroprofilerFrames,
  });

export default useClientSessionMicroprofilerDump;
