import { useState } from 'react';
import type { TGameDetailsField } from './isGameDetailsComplete';
import type { TGameDetailsFulfillment } from './useGameDetailsComplete';

const useMissingGameDetailsSession = ({
  enabled,
  fulfillment,
  missingFields,
  isSaving,
  hasSaveError,
  closeOnError = false,
  hasUnsavedChanges = false,
}: {
  enabled: boolean;
  fulfillment: TGameDetailsFulfillment;
  missingFields: readonly TGameDetailsField[] | undefined;
  isSaving: boolean;
  hasSaveError: boolean;
  closeOnError?: boolean;
  hasUnsavedChanges?: boolean;
}) => {
  const [session, setSession] = useState<{
    missingFields: readonly TGameDetailsField[] | undefined;
  } | null>(() => (enabled && fulfillment === 'incomplete' ? { missingFields } : null));

  // Keep drafts through pending lookups and failed saves. On Creator Hub, return to status after
  // a lookup error only when there is no unsaved input to lose.
  let currentSession = session;
  if (
    !enabled ||
    ((fulfillment === 'complete' ||
      (closeOnError && fulfillment === 'error' && !hasUnsavedChanges)) &&
      !isSaving &&
      !hasSaveError)
  ) {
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
