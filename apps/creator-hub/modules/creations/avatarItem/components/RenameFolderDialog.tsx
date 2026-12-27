import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  TextInput,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import { MaxFolderNameLength } from '../constants/avatarItemConstants';
import useUpdateFolderMutation from '../hooks/useUpdateFolderMutation';

export interface RenameFolderDialogProps {
  selectedFolderId: string;
  selectedFolderName: string;
  onClose: () => void;
  onFolderUpdated: (folderId: string) => void;
  onFolderContentsUpdated: () => void;
}

// Mounted only while open (by FolderActionsMenu), so the field initializes from the current folder
// name on every open without a reset effect.
const RenameFolderDialog: FunctionComponent<RenameFolderDialogProps> = ({
  selectedFolderId,
  selectedFolderName,
  onClose,
  onFolderUpdated,
  onFolderContentsUpdated,
}) => {
  const { translate } = useTranslation();
  const { enqueue, close: closeSnackbar } = useSnackbar();
  const [newFolderName, setNewFolderName] = useState<string>(selectedFolderName);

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

  const { updateFolder, isUpdatingFolder } = useUpdateFolderMutation({
    onSuccess: () => {
      showBottomMsg(translate('Message.UpdateFolderSuccess'));
      onFolderContentsUpdated();
      onFolderUpdated(selectedFolderId);
      onClose();
    },
    onError: showBottomMsg,
  });

  const handleSubmit = useCallback(
    (event?: React.SyntheticEvent<HTMLFormElement>) => {
      if (event) {
        event.preventDefault();
      }

      if (!newFolderName.trim()) {
        showBottomMsg(translate('Error.FolderNameEmpty'));
        return;
      }

      updateFolder({ folderId: selectedFolderId, folderName: newFolderName.trim() });
    },
    [newFolderName, selectedFolderId, showBottomMsg, updateFolder, translate],
  );

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
      size='Large'
      isModal
      hasCloseAffordance={false}>
      <DialogContent className='width-full'>
        <DialogBody className='flex flex-col gap-medium'>
          <DialogTitle className='text-heading-small margin-y-none'>
            {translate('Action.RenameFolder')}
          </DialogTitle>
          <form onSubmit={handleSubmit} id='rename-folder-form'>
            <TextInput
              id='newFolderName'
              label={translate('Label.FolderName')}
              placeholder={translate('Label.FolderName')}
              maxLength={MaxFolderNameLength}
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              helperText={`${newFolderName.length}/${MaxFolderNameLength}`}
            />
          </form>
        </DialogBody>
        <DialogFooter className='flex flex-row items-center justify-end gap-small'>
          <Button variant='Standard' type='button' size='Medium' onClick={onClose}>
            {translate('Action.Cancel')}
          </Button>
          <Button
            type='submit'
            form='rename-folder-form'
            isDisabled={isUpdatingFolder}
            variant='Emphasis'
            size='Medium'
            isLoading={isUpdatingFolder}>
            {translate('Action.Update')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RenameFolderDialog;
