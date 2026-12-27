import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { TQuestionnaireStepSaveStatus } from '../containers/v2/stepper/QuestionnaireStepFooter';
import { useQuestionnaireStepFailure } from '../contexts/QuestionnaireStepFailureContext';

const subscribeToConnection = (onChange: () => void) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
};

const getIsOnline = () => navigator.onLine;
const getServerIsOnline = () => true;

/**
 * An embedded step's autosave failures: the footer status, a Retry, a save once the connection
 * returns, and one failure log per run of failed saves.
 */
const useFailedSaveRetry = (
  saveStatus: 'saved' | 'unsaved' | 'failed' | null,
  isSaving: boolean,
  save: () => Promise<boolean>,
) => {
  const isOnline = useSyncExternalStore(subscribeToConnection, getIsOnline, getServerIsOnline);
  const { onFailure } = useQuestionnaireStepFailure();
  const hasSaveFailed = saveStatus === 'failed';

  // Each answer saves again, so later failures in the run aren't new step views.
  const hasLoggedFailureRef = useRef(false);
  useEffect(() => {
    if (saveStatus === 'saved') {
      hasLoggedFailureRef.current = false;
    } else if (hasSaveFailed && !hasLoggedFailureRef.current) {
      hasLoggedFailureRef.current = true;
      onFailure?.({ reason: navigator.onLine ? 'autosave' : 'autosaveOffline', isRetry: false });
    }
  }, [hasSaveFailed, onFailure, saveStatus]);

  const wasOnlineRef = useRef(isOnline);
  useEffect(() => {
    const isBackOnline = isOnline && !wasOnlineRef.current;
    wasOnlineRef.current = isOnline;
    if (isBackOnline && hasSaveFailed) {
      void save();
    }
  }, [hasSaveFailed, isOnline, save]);

  const retrySave = useCallback(() => {
    onFailure?.({ reason: 'autosave', isRetry: true });
    void save();
  }, [onFailure, save]);

  let footerSaveStatus: TQuestionnaireStepSaveStatus = saveStatus;
  if (isSaving) {
    footerSaveStatus = 'saving';
  } else if (hasSaveFailed && !isOnline) {
    footerSaveStatus = 'offline';
  }

  return { footerSaveStatus, retrySave };
};

export default useFailedSaveRetry;
