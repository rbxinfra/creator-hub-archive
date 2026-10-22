import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import { RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum } from '@rbx/client-itemconfiguration/v1';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Dropdown,
  Menu,
  MenuItem,
  TextArea,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import { MaxItemsPerFolderAddRequest } from '../constants/avatarItemConstants';
import useAddItemToFolderMutation from '../hooks/useAddItemToFolderMutation';

const ItemIdsInputRows = 3;

const isFolderItemType = (
  value: string,
): value is RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum =>
  value === RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Asset ||
  value === RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Bundle;

/**
 * Parses a comma/whitespace/newline-separated list of item IDs into a de-duplicated, trimmed list
 * (dropping empty entries). Non-numeric entries are preserved so callers can validate them.
 */
export const parseItemIds = (raw: string): string[] => {
  const ids = raw
    .split(/[\s,]+/)
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
  return [...new Set(ids)];
};

const isNumericId = (id: string): boolean => /^\d+$/.test(id);

export interface AddItemToFolderDialogProps {
  selectedFolderId: string;
  onClose: () => void;
  onFolderContentsUpdated: () => void;
}

// Mounted only while open (by FolderActionsMenu), so the form starts from its defaults on every open
// without a reset effect.
const AddItemToFolderDialog: FunctionComponent<AddItemToFolderDialogProps> = ({
  selectedFolderId,
  onClose,
  onFolderContentsUpdated,
}) => {
  const { translate } = useTranslation();
  const { enqueue, close: closeSnackbar } = useSnackbar();
  const [itemIdsInput, setItemIdsInput] = useState<string>('');
  const [itemType, setItemType] =
    useState<RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum>(
      RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Asset,
    );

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

  const { addItemsToFolder, isAddingItems } = useAddItemToFolderMutation({
    onSuccess: () => {
      showBottomMsg(translate('Message.AddItemsToFolderSuccess'));
      onFolderContentsUpdated();
      onClose();
    },
    onError: showBottomMsg,
  });

  const handleSubmit = useCallback(
    (event?: React.SyntheticEvent<HTMLFormElement>) => {
      if (event) {
        event.preventDefault();
      }

      const itemIds = parseItemIds(itemIdsInput);
      if (itemIds.length === 0) {
        showBottomMsg(translate('Error.ItemIdEmpty'));
        return;
      }
      if (itemIds.some((id) => !isNumericId(id))) {
        showBottomMsg(translate('Error.ItemIdInvalid'));
        return;
      }
      if (itemIds.length > MaxItemsPerFolderAddRequest) {
        showBottomMsg(
          translate('Error.TooManyItemsToAdd', { max: String(MaxItemsPerFolderAddRequest) }),
        );
        return;
      }

      addItemsToFolder({ itemIds, itemType, folderId: selectedFolderId });
    },
    [itemIdsInput, itemType, selectedFolderId, showBottomMsg, addItemsToFolder, translate],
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
            {translate('Label.AddItemsToFolder')}
          </DialogTitle>
          <form onSubmit={handleSubmit} id='add-item-form'>
            <div className='flex flex-col gap-medium padding-top-small'>
              <TextArea
                id='itemIds'
                label={translate('Label.ItemIds')}
                value={itemIdsInput}
                onChange={(e) => setItemIdsInput(e.target.value)}
                rows={ItemIdsInputRows}
                textareaClassName='[resize:vertical]'
                placeholder={translate('Placeholder.ItemIdsCsv')}
              />
              <Dropdown
                label={translate('Label.ItemType')}
                placeholder={translate('Label.ItemType')}
                size='Medium'
                value={itemType}
                onValueChange={(value) => {
                  if (isFolderItemType(value)) {
                    setItemType(value);
                  }
                }}>
                <Menu>
                  <MenuItem
                    value={RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Asset}
                    title={translate('Label.Asset')}
                  />
                  <MenuItem
                    value={RobloxItemConfigurationApiModelsFolderFolderItemItemTypeEnum.Bundle}
                    title={translate('Label.Bundle')}
                  />
                </Menu>
              </Dropdown>
            </div>
          </form>
        </DialogBody>
        <DialogFooter className='flex flex-row items-center justify-end gap-small'>
          <Button variant='Standard' type='button' size='Medium' onClick={onClose}>
            {translate('Action.Cancel')}
          </Button>
          <Button
            type='submit'
            form='add-item-form'
            isDisabled={isAddingItems}
            variant='Emphasis'
            size='Medium'
            isLoading={isAddingItems}>
            {translate('Action.AddItemsToFolder')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AddItemToFolderDialog;
