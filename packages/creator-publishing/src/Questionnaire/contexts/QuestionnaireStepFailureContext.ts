import { createContext, useContext } from 'react';
import type { QuestionnaireStepFailure } from '../utils/questionnaireEvents';

export interface QuestionnaireStepFailureContextValue {
  /** Logs each failure as it shows, and each retry of it. */
  onFailure?: (failure: QuestionnaireStepFailure) => void;
  /** Reports whether a failure replaces the step's content. */
  onFailureShownChange?: (isShown: boolean) => void;
}

const QuestionnaireStepFailureContext = createContext<QuestionnaireStepFailureContextValue>({});

export const QuestionnaireStepFailureProvider = QuestionnaireStepFailureContext.Provider;

export const useQuestionnaireStepFailure = (): QuestionnaireStepFailureContextValue =>
  useContext(QuestionnaireStepFailureContext);
