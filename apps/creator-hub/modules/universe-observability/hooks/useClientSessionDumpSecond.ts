import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import { MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';
import useClientSessionMetadata from './useClientSessionMetadata';
import useServerJobTimelineBounds from './useServerJobTimelineBounds';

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
  const isServerJob = jobId !== undefined;
  const clientMetadata = useClientSessionMetadata({
    universeId: isServerJob ? undefined : universeId,
    sessionId: isServerJob ? undefined : sessionId,
  });
  const serverTimelineBounds = useServerJobTimelineBounds({
    universeId: isServerJob ? universeId : undefined,
    jobId,
  });
  const defaultStartMs = isServerJob
    ? serverTimelineBounds.openingTimestampMs
    : clientMetadata.data?.startedTime.getTime();
  const isError = isServerJob ? serverTimelineBounds.isError : clientMetadata.isError;
  const isPending = isServerJob ? serverTimelineBounds.isPending : clientMetadata.isPending;
  const timestampMs = committedTimestampMs ?? defaultStartMs;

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
