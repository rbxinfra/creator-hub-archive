import type { FunctionComponent } from 'react';
import { useTranslation } from '@rbx/intl';
import TrackedMenuItem from '../../common/components/TrackedMenuItem';

export interface ItemCardAddToFolderButtonProps {
  onOpenDialog: VoidFunction;
}

const ItemCardAddToFolderButton: FunctionComponent<ItemCardAddToFolderButtonProps> = ({
  onOpenDialog,
}) => {
  const { translate } = useTranslation();

  return (
    <TrackedMenuItem
      onClick={onOpenDialog}
      itemKey='Action.AddToFolder'
      title={translate('Action.AddToFolder')}
    />
  );
};

export default ItemCardAddToFolderButton;
