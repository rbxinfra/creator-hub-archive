import { useState } from 'react';
import type { TGameDetailsField } from './isGameDetailsComplete';
import type { TGameDetailsFulfillment } from './useGameDetailsComplete';

const useMissingGameDetailsSession = ({
  enabled,
  fulfillment,
  missingFields,
  isSaving,
  hasSaveError,
}: {
  enabled: boolean;
  fulfillment: TGameDetailsFulfillment;
  missingFields: readonly TGameDetailsField[] | undefined;
  isSaving: boolean;
  hasSaveError: boolean;
}) => {
  const [session, setSession] = useState<{
    missingFields: readonly TGameDetailsField[] | undefined;
  } | null>(() => (enabled && fulfillment === 'incomplete' ? { missingFields } : null));

  // Keep the original fields through media lookups and partial saves, but close immediately once
  // the save has fulfilled them. React rerenders this hook after the conditional state update.
  let currentSession = session;
  if (!enabled || (fulfillment === 'complete' && !isSaving && !hasSaveError)) {
    currentSession = null;
  } else if (currentSession === null && fulfillment === 'incomplete') {
    currentSession = { missingFields };
  }
  if (currentSession !== session) {
    setSession(currentSession);
  }

  return currentSession;
};

export default useMissingGameDetailsSession;
