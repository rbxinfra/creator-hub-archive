import { useDeferredValue } from 'react';
import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import { MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';
import useClientSessionMetadata from './useClientSessionMetadata';

type UseClientSessionDumpSecondParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

/**
 * The second of the session a dump chart describes. Dumps follow every position a scrubber drag
 * passes through, not only where it comes to rest, and describe the start of the session until a
 * reader moves elsewhere.
 *
 * The position is deferred so the scrubber repaints under the reader's hand first, and chart
 * renders that a faster drag has already moved past are dropped rather than queued.
 */
const useClientSessionDumpSecond = ({
  universeId,
  sessionId,
}: UseClientSessionDumpSecondParams) => {
  const { selection } = useClientSessionTimeline();
  const selectedTimestampMs = useDeferredValue(selection?.timestampMs);
  const {
    data: metadata,
    isError,
    isPending,
  } = useClientSessionMetadata({
    universeId,
    sessionId,
  });
  const timestampMs = selectedTimestampMs ?? metadata?.startedTime.getTime();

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
