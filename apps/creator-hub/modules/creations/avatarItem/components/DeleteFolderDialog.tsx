import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import useDeleteFolderMutation from '../hooks/useDeleteFolderMutation';

export interface DeleteFolderDialogProps {
  selectedFolderId: string;
  onClose: () => void;
  onFolderDeleted: () => void;
}

const DeleteFolderDialog: FunctionComponent<DeleteFolderDialogProps> = ({
  selectedFolderId,
  onClose,
  onFolderDeleted,
}) => {
  const { translate } = useTranslation();
  const { enqueue, close: closeSnackbar } = useSnackbar();

  const showBottomMsg = useCallback(
    (msg: string) => {
      enqueue({
        message: msg,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        autoHideDuration: 3000,
        autoHide: true,
        onClose: closeSnackbar,
      });
    },
    [enqueue, closeSnackbar],
  );

  const { deleteFolder, isDeletingFolder } = useDeleteFolderMutation({
    onSuccess: () => {
      showBottomMsg(translate('Message.DeleteFolderSuccess'));
      onFolderDeleted();
      onClose();
    },
    onError: showBottomMsg,
  });

  const handleConfirm = useCallback(() => {
    deleteFolder(selectedFolderId);
  }, [deleteFolder, selectedFolderId]);

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
      size='Medium'
      isModal
      hasCloseAffordance={false}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-medium'>
          <DialogTitle className='text-heading-small margin-y-none'>
            {translate('Action.Confirm')}
          </DialogTitle>
          <span className='text-body-medium content-default'>
            {translate('Message.ConfirmFolderDeletion')}
          </span>
        </DialogBody>
        <DialogFooter className='flex flex-row items-center justify-end gap-small'>
          <Button variant='Standard' type='button' size='Medium' onClick={onClose}>
            {translate('Action.Cancel')}
          </Button>
          <Button
            variant='Alert'
            type='button'
            size='Medium'
            isDisabled={isDeletingFolder}
            isLoading={isDeletingFolder}
            onClick={handleConfirm}>
            {translate('Action.Delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteFolderDialog;
