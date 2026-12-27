import type { QuestionnaireNotification } from '@rbx/creator-publishing/Questionnaire';
import { toast } from '@modules/monetization-shared/snackbar/actions';

/**
 * Shows a questionnaire notification in Creator Hub's shared snackbar, which has a single text line.
 * A success title is always the generic "Success", so only the message is shown. An error can carry
 * its detail in either field (e.g. "Validation failed" plus what to fix), so both are shown, as the
 * previous two-line alert did.
 */
const showQuestionnaireNotification = ({ severity, title, message }: QuestionnaireNotification) => {
  toast({
    title: severity === 'error' ? [title, message].filter(Boolean).join(' ') : message || title,
    icon: severity === 'error' ? 'icon-regular-circle-x' : 'icon-regular-circle-check',
  });
};

export default showQuestionnaireNotification;
