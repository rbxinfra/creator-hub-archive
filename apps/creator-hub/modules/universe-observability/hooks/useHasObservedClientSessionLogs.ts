import { useState } from 'react';

type UseHasObservedClientSessionLogsParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  /** The session's client or server logs; only whether there are any matters. */
  readonly logs: readonly unknown[];
};

/**
 * Whether this session has returned any logs at all, under any filter. A filtered table with no
 * rows only says its filter matched nothing once the session is known to have logs; otherwise it
 * would claim a filter hid logs the session never had.
 *
 * Proof is kept across filter-query replacements, which start over with no rows. Adjusting state
 * during render avoids an effect-only extra frame with the wrong empty-state label.
 */
const useHasObservedClientSessionLogs = ({
  universeId,
  sessionId,
  logs,
}: UseHasObservedClientSessionLogsParams): boolean => {
  const sessionKey = `${String(universeId)}:${String(sessionId)}`;
  const [logObservation, setLogObservation] = useState({
    sessionKey,
    hasObservedLogs: logs.length > 0,
  });
  if (logObservation.sessionKey !== sessionKey) {
    setLogObservation({ sessionKey, hasObservedLogs: logs.length > 0 });
  } else if (!logObservation.hasObservedLogs && logs.length > 0) {
    setLogObservation({ sessionKey, hasObservedLogs: true });
  }
  return logObservation.sessionKey === sessionKey && logObservation.hasObservedLogs;
};

export default useHasObservedClientSessionLogs;
