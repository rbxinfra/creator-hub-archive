import {
  ClientSessionDumpType,
  type ClientSessionDumpResult,
  type ClientSessionMemorySection,
} from '../types/ClientSessionDump';
import { fetchMockMemorySections } from '../utils/mockClientSessionDumps';
import useClientSessionDump from './useClientSessionDump';

type UseClientSessionMemoryDumpParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

// TODO: Query the session's memory dump endpoint once it is available.
const useClientSessionMemoryDump = ({
  universeId,
  sessionId,
}: UseClientSessionMemoryDumpParams): ClientSessionDumpResult<
  readonly ClientSessionMemorySection[]
> =>
  useClientSessionDump({
    universeId,
    sessionId,
    type: ClientSessionDumpType.Memory,
    fetchDump: fetchMockMemorySections,
  });

export default useClientSessionMemoryDump;
