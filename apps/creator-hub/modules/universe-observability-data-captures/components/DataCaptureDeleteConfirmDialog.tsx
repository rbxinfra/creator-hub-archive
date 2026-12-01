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
import { useDeleteDataCaptureRequest } from '../hooks/useDataCaptureClientRequests';

type DataCaptureDeleteConfirmDialogProps = {
  universeId: number;
  requestKey: string | null;
  onDismiss: () => void;
};

type OpenDeleteDialogProps = Omit<DataCaptureDeleteConfirmDialogProps, 'requestKey'> & {
  requestKey: string;
};

/** The open dialog. It only mounts for a request being deleted, so a table row costs nothing while closed. */
const OpenDeleteDialog: FC<OpenDeleteDialogProps> = ({ universeId, requestKey, onDismiss }) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const {
    mutateAsync: deleteRequest,
    isPending: isDeleting,
    error: deleteError,
    reset,
  } = useDeleteDataCaptureRequest(universeId);
  const dismiss = useCallback(() => {
    reset();
    onDismiss();
  }, [onDismiss, reset]);
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && !isDeleting) {
        dismiss();
      }
    },
    [dismiss, isDeleting],
  );
  const confirmDelete = useCallback(() => {
    // The refreshed list can unmount this dialog with its row, so close from the promise rather
    // than from a mutate callback, which would not run after an unmount. A failure is shown from
    // the mutation's `error`.
    deleteRequest(requestKey).then(dismiss, () => undefined);
  }, [deleteRequest, dismiss, requestKey]);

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
          {deleteError === null ? null : (
            <span className='text-body-medium content-system-alert' role='alert'>
              {tPendingTranslation(
                'Could not delete the data capture request. Please try again later.',
                'Error shown in the delete dialog when deleting a data capture request fails.',
                translationKey(
                  'Error.DataCapture.DeleteFailed',
                  TranslationNamespace.AnalyticsObservability,
                ),
              )}
            </span>
          )}
        </DialogBody>
        <DialogFooter className='flex gap-x-small'>
          <Button
            size='Medium'
            variant='Alert'
            type='button'
            className='fill basis-0'
            isLoading={isDeleting}
            onClick={confirmDelete}>
            {translate(translationKey('Action.Delete', TranslationNamespace.Analytics))}
          </Button>
          <Button
            size='Medium'
            variant='Standard'
            type='button'
            className='fill basis-0'
            isDisabled={isDeleting}
            onClick={dismiss}>
            {translate(translationKey('Action.Cancel', TranslationNamespace.Analytics))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const DataCaptureDeleteConfirmDialog: FC<DataCaptureDeleteConfirmDialogProps> = ({
  requestKey,
  ...props
}) => {
  if (requestKey == null) {
    return null;
  }
  return <OpenDeleteDialog requestKey={requestKey} {...props} />;
};

export default DataCaptureDeleteConfirmDialog;
