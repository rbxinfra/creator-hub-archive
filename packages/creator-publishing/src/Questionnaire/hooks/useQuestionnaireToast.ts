import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';

function useQuestionnaireToast() {
  const { onNotify } = useQuestionnaireHost();
  const { translate } = useTranslation();

  const showToastError = useCallback(
    (title: string, message: string) => onNotify?.({ severity: 'error', title, message }),
    [onNotify],
  );

  const showToastUserError = useCallback(
    (titleKey: string, messageKey: string) => {
      if (translate) {
        showToastError(translate(titleKey), translate(messageKey));
      }
    },
    [showToastError, translate],
  );

  const showToastSuccess = useCallback(
    (isSubmit: boolean) => {
      if (translate) {
        onNotify?.({
          severity: 'success',
          title: translate('Title.SubmitSuccess'),
          message: translate(isSubmit ? 'Message.SubmitSuccess' : 'Message.SaveSuccess'),
        });
      }
    },
    [onNotify, translate],
  );

  return {
    showToastError,
    showToastUserError,
    showToastSuccess,
  };
}

export default useQuestionnaireToast;
