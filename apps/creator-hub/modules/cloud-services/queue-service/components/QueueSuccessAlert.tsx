import type { FunctionComponent } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type QueueSuccessMessage = {
  type: 'created' | 'saved' | 'deleted';
  queueName: string;
};

type QueueSuccessAlertProps = {
  message: QueueSuccessMessage;
  onDismiss: () => void;
};

const QueueSuccessAlert: FunctionComponent<QueueSuccessAlertProps> = ({ message, onDismiss }) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  const getTitle = () => {
    switch (message.type) {
      case 'created':
        return tPendingTranslation(
          'Created queue {name}.',
          'Created queue {name}.',
          translationKey('Message.QueueServiceQueueCreated', TranslationNamespace.CloudServices),
          { name: message.queueName },
        );
      case 'saved':
        return tPendingTranslation(
          'Saved changes to {name}.',
          'Saved changes to {name}.',
          translationKey('Message.QueueServiceQueueSaved', TranslationNamespace.CloudServices),
          { name: message.queueName },
        );
      case 'deleted':
        return tPendingTranslation(
          'Deleted queue {name}.',
          'Deleted queue {name}.',
          translationKey('Message.QueueServiceQueueDeleted', TranslationNamespace.CloudServices),
          { name: message.queueName },
        );
      default: {
        const exhaustiveCheck: never = message.type;
        return exhaustiveCheck;
      }
    }
  };

  return (
    <Alert
      severity='Success'
      variant='Feedback'
      onDismiss={onDismiss}
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <span>{getTitle()}</span>
    </Alert>
  );
};

export default QueueSuccessAlert;
