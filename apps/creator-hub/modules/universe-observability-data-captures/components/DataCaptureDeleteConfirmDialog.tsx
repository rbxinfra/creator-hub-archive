import type { FC } from 'react';
import { useCallback } from 'react';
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

type DataCaptureDeleteConfirmDialogProps = {
  requestKey: string | null;
  onDismiss: () => void;
  onDelete: () => Promise<void>;
};

const DataCaptureDeleteConfirmDialog: FC<DataCaptureDeleteConfirmDialogProps> = ({
  requestKey,
  onDismiss,
  onDelete,
}) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        onDismiss();
      }
    },
    [onDismiss],
  );
  const confirmDelete = useCallback(() => {
    void onDelete().then(onDismiss);
  }, [onDelete, onDismiss]);

  if (requestKey == null) {
    return null;
  }

  return (
    <Dialog
      open
      onOpenChange={handleOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-y-xsmall'>
          <DialogTitle className='text-heading-medium margin-none'>
            {tPendingTranslation(
              'Delete data capture request?',
              'Title of the dialog that confirms deleting a data capture request.',
              translationKey(
                'Dialog.DeleteDataCapture.Title',
                TranslationNamespace.AnalyticsObservability,
              ),
            )}
          </DialogTitle>
          <p className='text-body-medium content-default margin-none'>
            {tPendingTranslation(
              'Are you sure you want to delete "{name}"? This action cannot be undone.',
              'Body of the dialog that confirms deleting a data capture request. {name} is the request key.',
              translationKey(
                'Dialog.DeleteDataCapture.Body',
                TranslationNamespace.AnalyticsObservability,
              ),
              { name: requestKey },
            )}
          </p>
        </DialogBody>
        <DialogFooter className='flex gap-x-small'>
          <Button
            size='Medium'
            variant='Alert'
            type='button'
            className='fill basis-0'
            onClick={confirmDelete}>
            {translate(translationKey('Action.Delete', TranslationNamespace.Analytics))}
          </Button>
          <Button
            size='Medium'
            variant='Standard'
            type='button'
            className='fill basis-0'
            onClick={onDismiss}>
            {translate(translationKey('Action.Cancel', TranslationNamespace.Analytics))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DataCaptureDeleteConfirmDialog;
