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
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import { toastDurationTime } from '@modules/miscellaneous/common';
import {
  useCreateFolderMutation,
  useUpdateFolderMutation,
} from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import { MaxFolderNameLength } from '../constants/avatarItemConstants';

const FolderNameModeratedErrorCode = 14;
const TooManyFoldersErrorCode = 20;

export interface CreateFolderDialogProps {
  open: boolean;
  onClose: () => void;
  groupId?: number;
  /** When provided, the dialog renames this folder instead of creating a new one. */
  folderId?: string;
  /** Initial value for the name field (used to prefill in rename mode). */
  initialName?: string;
  onFolderCreated?: (folderId: string) => void;
  onFolderRenamed?: (folderId: string) => void;
}

const CreateFolderDialog: FunctionComponent<React.PropsWithChildren<CreateFolderDialogProps>> = ({
  open,
  onClose,
  groupId,
  folderId,
  initialName,
  onFolderCreated,
  onFolderRenamed,
}) => {
  const { translate } = useTranslation();
  const { enqueue, close: closeSnackbar } = useSnackbar();
  const isRenameMode = folderId !== undefined && folderId.length > 0;
  // The dialog is only mounted while open (see call sites), so the field initializes fresh from
  // initialName on each open — no reset effect needed.
  const [folderName, setFolderName] = useState<string>(initialName ?? '');

  const showBottomMsg = useCallback(
    (msg: string) => {
      enqueue({
        message: msg,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        autoHideDuration: toastDurationTime,
        autoHide: true,
        onClose: closeSnackbar,
      });
    },
    [enqueue, closeSnackbar],
  );

  const showFolderNameError = useCallback(
    async (error: unknown, fallbackMessage: string) => {
      const errorResponse = await tryParseResponseError(error);
      if (errorResponse?.code === FolderNameModeratedErrorCode) {
        showBottomMsg(translate('Error.FolderNameModerated'));
        return;
      }
      if (errorResponse?.code === TooManyFoldersErrorCode) {
        showBottomMsg(translate('Error.TooManyFolders'));
        return;
      }
      showBottomMsg(fallbackMessage);
    },
    [showBottomMsg, translate],
  );

  const { mutate: createFolder, isPending: isCreating } = useCreateFolderMutation(
    itemconfigurationClient,
    {
      onSuccess: (createdFolderId) => {
        showBottomMsg(translate('Message.CreateFolderSuccess'));
        onFolderCreated?.(createdFolderId);
        onClose();
      },
      onError: (error) => showFolderNameError(error, translate('Error.CreateFolderFailure')),
    },
  );

  const { mutate: renameFolder, isPending: isRenaming } = useUpdateFolderMutation(
    itemconfigurationClient,
    {
      onSuccess: () => {
        showBottomMsg(translate('Message.UpdateFolderSuccess'));
        onFolderRenamed?.(folderId ?? '');
        onClose();
      },
      onError: (error) => showFolderNameError(error, translate('Error.UpdateFolderFailure')),
    },
  );

  const isPending = isRenameMode ? isRenaming : isCreating;

  const handleSubmit = useCallback(
    (event?: React.SyntheticEvent<HTMLFormElement>) => {
      if (event) {
        event.preventDefault();
      }
      const trimmed = folderName.trim();
      if (!trimmed) {
        showBottomMsg(translate('Error.FolderNameEmpty'));
        return;
      }
      if (isRenameMode) {
        renameFolder({ folderId: folderId ?? '', name: trimmed });
      } else {
        createFolder({ name: trimmed, groupId });
      }
    },
    [
      folderName,
      isRenameMode,
      renameFolder,
      createFolder,
      showBottomMsg,
      translate,
      folderId,
      groupId,
    ],
  );

  return (
    <Dialog
      open={open}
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
            {isRenameMode ? translate('Action.RenameFolder') : translate('Action.CreateFolder')}
          </DialogTitle>
          <form onSubmit={handleSubmit} id='create-folder-form'>
            <TextInput
              id='folderName'
              label={translate('Label.FolderName')}
              placeholder={translate('Label.FolderName')}
              maxLength={MaxFolderNameLength}
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              helperText={`${folderName.length}/${MaxFolderNameLength}`}
            />
          </form>
        </DialogBody>
        <DialogFooter className='flex flex-row items-center justify-end gap-small'>
          <Button variant='Standard' type='button' size='Medium' onClick={onClose}>
            {translate('Action.Cancel')}
          </Button>
          <Button
            type='submit'
            form='create-folder-form'
            variant='Emphasis'
            size='Medium'
            isDisabled={isPending}
            isLoading={isPending}>
            {isRenameMode ? translate('Action.Update') : translate('Action.Create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateFolderDialog;
