import { createContext, useContext } from 'react';

export interface QuestionnaireStepFailureContextValue {
  /** Reports whether a failure replaces the step's content. */
  onFailureShownChange?: (isShown: boolean) => void;
}

const QuestionnaireStepFailureContext = createContext<QuestionnaireStepFailureContextValue>({});

export const QuestionnaireStepFailureProvider = QuestionnaireStepFailureContext.Provider;

export const useQuestionnaireStepFailure = (): QuestionnaireStepFailureContextValue =>
  useContext(QuestionnaireStepFailureContext);
