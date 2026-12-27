import type { FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import { Button } from '@rbx/ui';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import AddItemToFolderDialog from './AddItemToFolderDialog';

export interface FolderEmptyStateProps {
  selectedFolderId: string;
  onFolderContentsUpdated: () => void;
}

const FolderEmptyState: FunctionComponent<FolderEmptyStateProps> = ({
  selectedFolderId,
  onFolderContentsUpdated,
}) => {
  const { translate } = useTranslation();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const openAddDialog = useCallback(() => setIsAddDialogOpen(true), []);
  const closeAddDialog = useCallback(() => setIsAddDialogOpen(false), []);

  return (
    <div className='flex flex-col items-center justify-center width-full radius-medium stroke-standard stroke-default'>
      <EmptyState
        size='small'
        illustration='avatarItem'
        title={translate('Heading.EmptyFolder')}
        description={translate('Description.EmptyFolder')}>
        <Button variant='contained' size='large' onClick={openAddDialog}>
          {translate('Action.AddItemsToFolder')}
        </Button>
      </EmptyState>
      {isAddDialogOpen && (
        <AddItemToFolderDialog
          selectedFolderId={selectedFolderId}
          onClose={closeAddDialog}
          onFolderContentsUpdated={onFolderContentsUpdated}
        />
      )}
    </div>
  );
};

export default FolderEmptyState;
