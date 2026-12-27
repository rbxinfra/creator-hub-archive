import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import { MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';
import useClientSessionTimelineBounds from './useClientSessionTimelineBounds';

type UseClientSessionDumpSecondParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly jobId?: string;
};

/**
 * The second of the session a dump chart describes. Dumps follow only where an interaction comes
 * to rest, not every position a scrubber drag passes through, and describe the start of the
 * session (or server job) until a reader moves elsewhere.
 */
const useClientSessionDumpSecond = ({
  universeId,
  sessionId,
  jobId,
}: UseClientSessionDumpSecondParams) => {
  const { committedTimestampMs } = useClientSessionTimeline();
  const { openingTimestampMs, isError, isPending } = useClientSessionTimelineBounds({
    universeId,
    sessionId,
    jobId,
    side: jobId === undefined ? SessionDetailsSide.Client : SessionDetailsSide.Server,
  });
  const timestampMs = committedTimestampMs ?? openingTimestampMs;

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
