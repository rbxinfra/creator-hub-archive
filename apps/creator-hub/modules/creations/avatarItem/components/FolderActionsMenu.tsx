import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import {
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import AddItemToFolderDialog from './AddItemToFolderDialog';
import DeleteFolderDialog from './DeleteFolderDialog';
import RenameFolderDialog from './RenameFolderDialog';

type ActiveDialog = 'rename' | 'add' | 'delete' | null;

export interface FolderActionsMenuProps {
  selectedFolderId: string;
  selectedFolderName: string;
  onFolderUpdated: (folderId: string) => void;
  onFolderContentsUpdated: () => void;
  onFolderDeleted: () => void;
}

const FolderActionsMenu: FunctionComponent<FolderActionsMenuProps> = ({
  selectedFolderId,
  selectedFolderName,
  onFolderUpdated,
  onFolderContentsUpdated,
  onFolderDeleted,
}) => {
  const { translate } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);

  const closeDialog = useCallback(() => {
    setActiveDialog(null);
  }, []);

  // Selecting an action closes the menu and opens the matching folder-level dialog. The dialogs live
  // outside the menu so they survive it closing.
  const openRenameDialog = useCallback(() => {
    setActiveDialog('rename');
    setIsMenuOpen(false);
  }, []);

  const openAddItemDialog = useCallback(() => {
    setActiveDialog('add');
    setIsMenuOpen(false);
  }, []);

  const openDeleteDialog = useCallback(() => {
    setActiveDialog('delete');
    setIsMenuOpen(false);
  }, []);

  return (
    <div>
      <Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <PopoverTrigger asChild>
          <IconButton
            as='button'
            icon='icon-filled-three-dots-horizontal'
            size='Large'
            variant='Utility'
            isCircular
            ariaLabel={translate('Label.FolderActions')}
          />
        </PopoverTrigger>
        <PopoverContent side='bottom' align='end' ariaLabel={translate('Label.FolderActions')}>
          <Menu size='Medium'>
            <MenuSection>
              <MenuItem
                value='rename'
                title={translate('Action.RenameFolder')}
                onSelect={openRenameDialog}
              />
              <MenuItem
                value='add'
                title={translate('Action.AddItemsToFolder')}
                onSelect={openAddItemDialog}
              />
              <MenuItem
                value='delete'
                title={translate('Action.DeleteFolder')}
                className='content-action-alert'
                onSelect={openDeleteDialog}
              />
            </MenuSection>
          </Menu>
        </PopoverContent>
      </Popover>
      {activeDialog === 'rename' && (
        <RenameFolderDialog
          selectedFolderId={selectedFolderId}
          selectedFolderName={selectedFolderName}
          onClose={closeDialog}
          onFolderUpdated={onFolderUpdated}
          onFolderContentsUpdated={onFolderContentsUpdated}
        />
      )}
      {activeDialog === 'add' && (
        <AddItemToFolderDialog
          selectedFolderId={selectedFolderId}
          onClose={closeDialog}
          onFolderContentsUpdated={onFolderContentsUpdated}
        />
      )}
      {activeDialog === 'delete' && (
        <DeleteFolderDialog
          selectedFolderId={selectedFolderId}
          onClose={closeDialog}
          onFolderDeleted={onFolderDeleted}
        />
      )}
    </div>
  );
};

export default FolderActionsMenu;
