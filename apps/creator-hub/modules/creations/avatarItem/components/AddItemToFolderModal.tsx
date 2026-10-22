import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum } from '@rbx/client-itemconfiguration/v1';
import {
  Autocomplete,
  AutocompleteOption,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  ProgressCircle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import { Item, toastDurationTime } from '@modules/miscellaneous/common';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import {
  getFoldersQueryKey,
  useAddItemToFolderMutation,
  useGetFolders,
} from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import type CreationData from '../../common/interfaces/CreationData';
import CreateFolderDialog from './CreateFolderDialog';

// itemconfiguration error codes surfaced by the add-item-to-folder endpoint.
const ErrorCode = {
  ItemIdInvalid: 3,
  ItemNotFound: 6,
  ItemNotOwned: 9,
} as const;

export interface AddItemToFolderModalProps {
  open: boolean;
  onClose: () => void;
  creation: CreationData;
  groupId?: number;
}

const mapItemToFolderItemType = (
  itemType: Item,
): RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum => {
  if (itemType === Item.CatalogAsset) {
    return RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Asset;
  }
  if (itemType === Item.Bundle) {
    return RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Bundle;
  }
  return RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Unknown;
};

const focusDialogInsteadOfFirstField = (event: Event) => {
  event.preventDefault();
  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.focus();
  }
};

const AddItemToFolderModal: FunctionComponent<
  React.PropsWithChildren<AddItemToFolderModalProps>
> = ({ open, onClose, creation, groupId }) => {
  const { translate } = useTranslation();
  const { enqueue, close: closeSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // Undefined while not searching, so the field shows the picked folder.
  const [searchText, setSearchText] = useState<string>();
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [isNewFolderOpen, setIsNewFolderOpen] = useState<boolean>(false);

  // Only fetch the folder list while the picker is open.
  const { data, isLoading, isError } = useGetFolders(itemconfigurationClient, groupId, open);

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

  const handleClose = useCallback(() => {
    setSearchText(undefined);
    setSelectedFolderId('');
    setIsNewFolderOpen(false);
    onClose();
  }, [onClose]);

  const { mutate: addItemToFolder, isPending } = useAddItemToFolderMutation(
    itemconfigurationClient,
    {
      onSuccess: () => {
        showBottomMsg(translate('Message.AddItemToFolderSuccess'));
        handleClose();
      },
      onError: async (error) => {
        const errorResponse = await tryParseResponseError(error);
        switch (errorResponse?.code ?? -1) {
          case ErrorCode.ItemIdInvalid:
            showBottomMsg(translate('Error.ItemIdInvalid'));
            break;
          case ErrorCode.ItemNotOwned:
            showBottomMsg(translate('Error.ItemNotOwned'));
            break;
          case ErrorCode.ItemNotFound:
            showBottomMsg(translate('Message.ItemNotFound'));
            break;
          default:
            showBottomMsg(translate('Error.AddItemToFolderFailure'));
            break;
        }
      },
    },
  );

  const handleAddItem = useCallback(() => {
    const itemType = mapItemToFolderItemType(creation.itemType);
    const rawId = creation.itemType === Item.CatalogAsset ? creation.assetId : creation.bundleId;
    addItemToFolder({ itemId: String(rawId ?? ''), itemType, folderId: selectedFolderId });
  }, [addItemToFolder, creation, selectedFolderId]);

  // After a folder is created in the sub-dialog, refresh the list and preselect the new folder.
  const handleFolderCreated = useCallback(
    (folderId: string) => {
      setIsNewFolderOpen(false);
      setSearchText(undefined);
      void queryClient.invalidateQueries({ queryKey: getFoldersQueryKey(groupId) });
      if (folderId) {
        setSelectedFolderId(folderId);
      }
    },
    [queryClient, groupId],
  );

  const folders = useMemo(() => {
    return (data?.folders ?? []).filter(
      (folder): folder is { folderId: string; name: string } => !!folder.folderId && !!folder.name,
    );
  }, [data]);

  const selectedFolderName =
    folders.find((folder) => folder.folderId === selectedFolderId)?.name ?? '';

  const filteredFolders = useMemo(() => {
    const query = (searchText ?? '').trim().toLowerCase();
    if (query.length === 0) {
      return folders;
    }
    return folders.filter((folder) => folder.name.toLowerCase().includes(query));
  }, [folders, searchText]);

  // Editing the picked folder's text means it's no longer the pick.
  const onInputValueChange = useCallback(
    (text: string) => {
      setSearchText(text);
      if (selectedFolderId && text !== selectedFolderName) {
        setSelectedFolderId('');
      }
    },
    [selectedFolderId, selectedFolderName],
  );

  // Picking also sets the input to the option's value, which isn't a search.
  const onValueChange = useCallback((folderId: string | undefined) => {
    setSearchText(undefined);
    setSelectedFolderId(folderId ?? '');
  }, []);

  const content = useMemo(() => {
    if (isLoading) {
      return (
        <div className='flex justify-center padding-medium'>
          <ProgressCircle
            variant='Indeterminate'
            size='Medium'
            ariaLabel={translate('Placeholder.SearchFolders')}
          />
        </div>
      );
    }
    if (isError) {
      return <span className='text-body-medium'>{translate('Error.LoadFoldersFailure')}</span>;
    }
    if (folders.length === 0) {
      // Reuse the same illustration the rest of the avatar-items section uses for its empty states.
      return (
        <EmptyState
          size='small'
          illustration='avatarItem'
          title={translate('Heading.NoFolders')}
          description={translate('Label.NoFoldersDescription')}
        />
      );
    }
    return (
      <Autocomplete
        label={translate('Label.Folder')}
        placeholder={translate('Placeholder.SearchFolders')}
        leadingIconName='icon-regular-magnifying-glass'
        value={selectedFolderId}
        inputValue={searchText ?? selectedFolderName}
        onInputValueChange={onInputValueChange}
        onValueChange={onValueChange}
        emptyState={translate('Label.NoMatchingFolders')}>
        {filteredFolders.map((folder) => (
          <AutocompleteOption key={folder.folderId} value={folder.folderId} title={folder.name} />
        ))}
      </Autocomplete>
    );
  }, [
    isLoading,
    isError,
    folders,
    filteredFolders,
    searchText,
    selectedFolderId,
    selectedFolderName,
    onInputValueChange,
    onValueChange,
    translate,
  ]);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            handleClose();
          }
        }}
        size='Large'
        isModal
        hasCloseAffordance={false}>
        <DialogContent className='width-full' onOpenAutoFocus={focusDialogInsteadOfFirstField}>
          <DialogBody className='flex flex-col gap-medium'>
            <DialogTitle className='text-heading-small margin-y-none'>
              {translate('Label.AddItemToFolder')}
            </DialogTitle>
            {content}
          </DialogBody>
          <DialogFooter className='flex flex-row items-center gap-small'>
            <Button
              variant='Standard'
              size='Medium'
              type='button'
              onClick={() => setIsNewFolderOpen(true)}>
              {translate('Action.NewFolder')}
            </Button>
            <Button
              variant='Standard'
              size='Medium'
              type='button'
              className='margin-left-auto'
              onClick={handleClose}>
              {translate('Action.Cancel')}
            </Button>
            <Button
              variant='Emphasis'
              size='Medium'
              type='button'
              isDisabled={!selectedFolderId || isPending}
              isLoading={isPending}
              onClick={handleAddItem}>
              {translate('Action.AddItemToFolder')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {isNewFolderOpen && (
        <CreateFolderDialog
          open
          onClose={() => setIsNewFolderOpen(false)}
          onFolderCreated={handleFolderCreated}
          groupId={groupId}
        />
      )}
    </>
  );
};

export default AddItemToFolderModal;
