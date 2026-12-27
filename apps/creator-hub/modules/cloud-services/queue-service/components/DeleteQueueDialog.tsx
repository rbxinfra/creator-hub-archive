import type { FunctionComponent } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import QueueApiErrorBanner from './QueueApiErrorBanner';

type DeleteQueueDialogProps = {
  queueName: string;
  isOpen: boolean;
  isDeleting: boolean;
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
};

const DeleteQueueDialog: FunctionComponent<DeleteQueueDialogProps> = ({
  queueName,
  isOpen,
  isDeleting,
  error,
  onConfirm,
  onClose,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const cancelLabel = translate(translationKey('Action.Cancel', TranslationNamespace.Controls));

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isDeleting) {
          onClose();
        }
      }}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={cancelLabel}>
      <DialogContent>
        <DialogBody>
          <DialogTitle>
            {tPendingTranslation(
              'Delete {name}?',
              'Delete {name}?',
              translationKey(
                'Heading.QueueServiceDeleteQueueConfirm',
                TranslationNamespace.CloudServices,
              ),
              { name: queueName },
            )}
          </DialogTitle>
          <div className='flex flex-col gap-medium'>
            <span className='text-body-medium content-default'>
              {tPendingTranslation(
                "This permanently deletes the queue and all buffered messages. This can't be undone.",
                "This permanently deletes the queue and all buffered messages. This can't be undone.",
                translationKey(
                  'Description.QueueServiceDeleteQueue',
                  TranslationNamespace.CloudServices,
                ),
              )}
            </span>
            {error != null && <QueueApiErrorBanner error={error} />}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant='Standard' isDisabled={isDeleting} onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant='Alert' isLoading={isDeleting} onClick={onConfirm}>
            {translate(translationKey('Action.Delete', TranslationNamespace.Controls))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteQueueDialog;
