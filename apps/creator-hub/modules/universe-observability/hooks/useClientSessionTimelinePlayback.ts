import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import { MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';

// Playback runs at the speed the session was lived, one second at a time, which is also the
// timeline scrubber's step, so every position it lands on is one a reader could scrub to by hand.
export const PLAYBACK_TICK_MS = MILLISECONDS_PER_SECOND;

type ClientSessionTimelinePlayback = {
  readonly isPlaying: boolean;
  readonly togglePlayback: () => void;
  /** Stops playback and returns the position to the start of the session. */
  readonly resetPlayback: () => void;
};

/**
 * Steps the shared session position forward through `bounds` while playing. Every step is a
 * commit, so the logs table and the dump charts follow the playback as they would a reader's
 * scrubbing.
 *
 * `openingTimestampMs` is where the session starts within `bounds`, and where a reset or a replay
 * returns to; it defaults to the start of `bounds`.
 */
const useClientSessionTimelinePlayback = (
  bounds: [number, number] | undefined,
  openingTimestampMs?: number,
): ClientSessionTimelinePlayback => {
  const { isPlaying, selectTimestamp, selection, setIsPlaying } = useClientSessionTimeline();
  const positionMsRef = useRef(selection?.timestampMs);
  useLayoutEffect(() => {
    positionMsRef.current = selection?.timestampMs;
  }, [selection]);

  const moveTo = useCallback(
    (timestampMs: number) => {
      positionMsRef.current = timestampMs;
      selectTimestamp({ phase: 'commit', source: 'controls', timestampMs });
    },
    [selectTimestamp],
  );

  useEffect(() => {
    if (!isPlaying || !bounds) {
      return undefined;
    }

    const [start, end] = bounds;
    const intervalId = window.setInterval(() => {
      const nextMs = Math.min(
        Math.max(positionMsRef.current ?? openingTimestampMs ?? start, start) + PLAYBACK_TICK_MS,
        end,
      );
      moveTo(nextMs);
      if (nextMs >= end) {
        setIsPlaying(false);
      }
    }, PLAYBACK_TICK_MS);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [bounds, isPlaying, moveTo, openingTimestampMs, setIsPlaying]);

  const togglePlayback = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (!bounds) {
      return;
    }

    const [start, end] = bounds;
    // Like a video that has finished, a session played to its end plays again from the start.
    if ((positionMsRef.current ?? start) >= end) {
      moveTo(openingTimestampMs ?? start);
    }
    setIsPlaying(true);
  }, [bounds, isPlaying, moveTo, openingTimestampMs, setIsPlaying]);

  const resetPlayback = useCallback(() => {
    setIsPlaying(false);
    if (bounds) {
      moveTo(openingTimestampMs ?? bounds[0]);
    }
  }, [bounds, moveTo, openingTimestampMs, setIsPlaying]);

  return { isPlaying, resetPlayback, togglePlayback };
};

export default useClientSessionTimelinePlayback;
