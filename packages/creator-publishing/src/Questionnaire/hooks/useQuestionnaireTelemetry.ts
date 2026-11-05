import { useCallback, useMemo } from 'react';
import type { QuestionnaireTelemetryContextValue } from '../contexts/QuestionnaireTelemetryContext';
import {
  logQuestionnaireQuestionViewed,
  logQuestionnaireSectionViewed,
} from '../utils/questionnaireEvents';
import useQuestionnaireTelemetryLogger from './useQuestionnaireTelemetryLogger';

interface UseQuestionnaireTelemetryOptions {
  attemptId: string;
  entryPoint: string;
  locale: string | null;
  questionnaireId?: string;
  universeId: number;
  /** Extra event parameters for section and question views. */
  parameters?: Readonly<Record<string, string>>;
}

const useQuestionnaireTelemetry = ({
  attemptId,
  entryPoint,
  locale,
  questionnaireId,
  universeId,
  parameters,
}: UseQuestionnaireTelemetryOptions): QuestionnaireTelemetryContextValue => {
  const unifiedLogger = useQuestionnaireTelemetryLogger();

  const onSectionViewed = useCallback<
    NonNullable<QuestionnaireTelemetryContextValue['onSectionViewed']>
  >(
    (sectionId, timing) => {
      if (!questionnaireId) {
        return;
      }
      logQuestionnaireSectionViewed(
        unifiedLogger,
        { attemptId, entryPoint, locale, questionnaireId, universeId, parameters },
        sectionId,
        timing,
      );
    },
    [attemptId, entryPoint, locale, parameters, questionnaireId, unifiedLogger, universeId],
  );

  const onQuestionViewed = useCallback<
    NonNullable<QuestionnaireTelemetryContextValue['onQuestionViewed']>
  >(
    (questionId, timing) => {
      if (!questionnaireId) {
        return;
      }
      logQuestionnaireQuestionViewed(
        unifiedLogger,
        { attemptId, entryPoint, locale, questionnaireId, universeId, parameters },
        questionId,
        timing,
      );
    },
    [attemptId, entryPoint, locale, parameters, questionnaireId, unifiedLogger, universeId],
  );

  return useMemo(
    () => ({ onQuestionViewed, onSectionViewed }),
    [onQuestionViewed, onSectionViewed],
  );
};

export default useQuestionnaireTelemetry;
