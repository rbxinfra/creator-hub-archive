import { createContext, useContext } from 'react';
import type { HelpInfo } from '../clients/experienceQuestionnaire';

/** Shows a View details link's help info in the guidance panel; `null` keeps the help dialog. */
const QuestionnaireHelpInfoContext = createContext<((helpInfo: HelpInfo) => void) | null>(null);

export const QuestionnaireHelpInfoProvider = QuestionnaireHelpInfoContext.Provider;

export const useOpenQuestionnaireHelpInfo = (): ((helpInfo: HelpInfo) => void) | null =>
  useContext(QuestionnaireHelpInfoContext);
