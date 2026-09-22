import type { FC, PropsWithChildren } from 'react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';

/** Which component last moved the session's position in time. */
export type ClientSessionTimelineSource = 'timeline' | 'logs';

/**
 * `change` reports a position an interaction is still passing through, such as a scrubber drag.
 * `commit` reports where an interaction came to rest, which is what work too expensive to run per
 * pointer move should key off.
 */
export type ClientSessionTimelinePhase = 'change' | 'commit';

export type ClientSessionTimelineUpdate = {
  readonly timestampMs: number;
  readonly source: ClientSessionTimelineSource;
  readonly phase: ClientSessionTimelinePhase;
};

export type ClientSessionTimelineSelection = {
  readonly timestampMs: number;
  readonly source: ClientSessionTimelineSource;
};

export type ClientSessionTimelineContextValue = {
  /** The live position, updated for every value an interaction passes through. */
  readonly selection: ClientSessionTimelineSelection | undefined;
  /** The last position an interaction came to rest at. */
  readonly committedTimestampMs: number | undefined;
  readonly selectTimestamp: (update: ClientSessionTimelineUpdate) => void;
};

const ClientSessionTimelineContext = createContext<ClientSessionTimelineContextValue | null>(null);

/**
 * Holds the one position in time that every component on a client session details page reads from
 * and writes to, so the timeline scrubber, the logs table, and any chart added later all describe
 * the same moment of the session.
 *
 * Updates carry their source because synchronization runs both ways: a component that follows the
 * selection also publishes one, and following its own publication would fight the reader who
 * caused it. Use `useExternalClientSessionTimestamp` rather than `selection` to follow a position
 * somewhere else on the page set.
 */
export const ClientSessionTimelineProvider: FC<PropsWithChildren> = ({ children }) => {
  const [selection, setSelection] = useState<ClientSessionTimelineSelection>();
  const [committedTimestampMs, setCommittedTimestampMs] = useState<number>();

  const selectTimestamp = useCallback(
    ({ phase, source, timestampMs }: ClientSessionTimelineUpdate) => {
      setSelection((currentSelection) =>
        currentSelection?.timestampMs === timestampMs && currentSelection.source === source
          ? currentSelection
          : { source, timestampMs },
      );
      if (phase === 'commit') {
        setCommittedTimestampMs(timestampMs);
      }
    },
    [],
  );

  const value = useMemo(
    () => ({ committedTimestampMs, selectTimestamp, selection }),
    [committedTimestampMs, selectTimestamp, selection],
  );

  return (
    <ClientSessionTimelineContext.Provider value={value}>
      {children}
    </ClientSessionTimelineContext.Provider>
  );
};

export const useClientSessionTimeline = (): ClientSessionTimelineContextValue => {
  const value = useContext(ClientSessionTimelineContext);
  if (!value) {
    throw new Error('useClientSessionTimeline must be used within a ClientSessionTimelineProvider');
  }
  return value;
};

/**
 * The selected position, but only while something other than `source` set it. A component that
 * both follows and publishes the selection uses this to move for everyone else on the page while
 * staying still under its own reader's hands.
 */
export const useExternalClientSessionTimestamp = (
  source: ClientSessionTimelineSource,
): number | undefined => {
  const { selection } = useClientSessionTimeline();
  return selection === undefined || selection.source === source ? undefined : selection.timestampMs;
};

export default ClientSessionTimelineContext;
