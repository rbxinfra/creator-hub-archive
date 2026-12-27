import { useCallback, useState } from 'react';
import {
  clearQuestionnaireAttemptId,
  getOrCreateQuestionnaireAttemptId,
  getQuestionnaireEntryPoint,
  logQuestionnaireCompleted,
  logQuestionnaireStarted,
} from '../utils/questionnaireEvents';
import useQuestionnaireTelemetryLogger from './useQuestionnaireTelemetryLogger';

interface UseQuestionnaireFunnelAttemptOptions {
  explicitEntryPoint?: string;
  locale: string | null;
  questionnaireId: string | undefined;
  universeId: number;
  /** Extra event parameters for the attempt's started and completed events. */
  parameters?: Readonly<Record<string, string>>;
}

interface StartAttemptOptions {
  // Pre-minted attempt ID (the mod-assist U18 start click mints at click time, and the Edit
  // choice mints once its seed save succeeds — both via `getOrCreateQuestionnaireAttemptId` so
  // the choice event and this start correlate). When omitted, the attempt ID is minted/resumed
  // from storage as usual.
  attemptId?: string;
  onStarted?: () => void;
}

interface UseQuestionnaireFunnelAttemptResult {
  attemptId: string;
  /** `extraParameters` are added to the completed event only. */
  completeAttempt: (extraParameters?: Readonly<Record<string, string>>) => void;
  entryPoint: string;
  startAttempt: (options?: StartAttemptOptions) => boolean;
}

const useQuestionnaireFunnelAttempt = ({
  explicitEntryPoint,
  locale,
  questionnaireId,
  universeId,
  parameters,
}: UseQuestionnaireFunnelAttemptOptions): UseQuestionnaireFunnelAttemptResult => {
  const unifiedLogger = useQuestionnaireTelemetryLogger();
  const [attemptId, setAttemptId] = useState('');
  const [entryPoint, setEntryPoint] = useState('');

  const startAttempt = useCallback(
    (options?: StartAttemptOptions): boolean => {
      if (!questionnaireId) {
        return false;
      }
      const nextAttemptId =
        options?.attemptId ?? getOrCreateQuestionnaireAttemptId(universeId, questionnaireId);
      const nextEntryPoint = getQuestionnaireEntryPoint(explicitEntryPoint);

      setAttemptId(nextAttemptId);
      setEntryPoint(nextEntryPoint);
      logQuestionnaireStarted(unifiedLogger, {
        attemptId: nextAttemptId,
        entryPoint: nextEntryPoint,
        locale,
        questionnaireId,
        universeId,
        parameters,
      });
      options?.onStarted?.();
      return true;
    },
    [explicitEntryPoint, locale, parameters, questionnaireId, unifiedLogger, universeId],
  );

  const completeAttempt = useCallback(
    (extraParameters?: Readonly<Record<string, string>>) => {
      if (questionnaireId) {
        logQuestionnaireCompleted(unifiedLogger, {
          attemptId,
          entryPoint,
          locale,
          questionnaireId,
          universeId,
          parameters: extraParameters ? { ...parameters, ...extraParameters } : parameters,
        });
        clearQuestionnaireAttemptId(universeId, questionnaireId);
      }
      setAttemptId('');
    },
    [attemptId, entryPoint, locale, parameters, questionnaireId, unifiedLogger, universeId],
  );

  return { attemptId, completeAttempt, entryPoint, startAttempt };
};

export default useQuestionnaireFunnelAttempt;
