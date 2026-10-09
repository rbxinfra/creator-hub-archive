import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import { MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';
import useClientSessionMetadata from './useClientSessionMetadata';

type UseClientSessionDumpSecondParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

/**
 * The second of the session a dump chart describes. Dumps are fetched per second, so they follow
 * only where an interaction comes to rest, not every position a scrubber drag passes through, and
 * describe the start of the session until a reader moves elsewhere.
 */
const useClientSessionDumpSecond = ({
  universeId,
  sessionId,
}: UseClientSessionDumpSecondParams) => {
  const { committedTimestampMs } = useClientSessionTimeline();
  const {
    data: metadata,
    isError,
    isPending,
  } = useClientSessionMetadata({
    universeId,
    sessionId,
  });
  const timestampMs = committedTimestampMs ?? metadata?.startedTime.getTime();

  if (timestampMs === undefined) {
    return { secondStartMs: undefined, isError, isPending: !isError && isPending };
  }
  return {
    secondStartMs: Math.floor(timestampMs / MILLISECONDS_PER_SECOND) * MILLISECONDS_PER_SECOND,
    isError: false,
    isPending: false,
  };
};

export default useClientSessionDumpSecond;
