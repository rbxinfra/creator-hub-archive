import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';

function useQuestionnaireToast() {
  const { onNotify } = useQuestionnaireHost();
  const { translate } = useTranslation();

  const showToastUserError = useCallback(
    (titleKey: string, messageKey: string) => {
      if (translate) {
        onNotify?.({
          severity: 'error',
          title: translate(titleKey),
          message: translate(messageKey),
        });
      }
    },
    [onNotify, translate],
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
    showToastUserError,
    showToastSuccess,
  };
}

export default useQuestionnaireToast;
