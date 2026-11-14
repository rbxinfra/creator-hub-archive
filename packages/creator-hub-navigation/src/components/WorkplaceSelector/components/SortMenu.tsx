import React, { useCallback } from 'react';
import { Menu, MenuItem, MenuSection } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { TSorts } from '../../../providers/WorkspaceProvider/constants';
import { WorkspaceSorts } from '../../../providers/WorkspaceProvider/constants';

type TSortMenu = {
  sortBy: TSorts;
  onSortUpdate: (sort: TSorts) => void;
};

const sortOptions = [
  { value: WorkspaceSorts.Priority, labelKey: 'Label.Priority' },
  { value: WorkspaceSorts.Recent, labelKey: 'Label.RecentlyUsed' },
  { value: WorkspaceSorts.CreatedAt, labelKey: 'Label.DateCreated' },
  { value: WorkspaceSorts.Alphabetically, labelKey: 'Label.Alphabetically' },
] as const;

const SortOption = ({
  label,
  isChecked,
  value,
  onSortUpdate,
}: {
  label: string;
  isChecked: boolean;
  value: TSorts;
  onSortUpdate: (sort: TSorts) => void;
}) => {
  const onSelect = useCallback(() => {
    onSortUpdate(value);
  }, [onSortUpdate, value]);

  return <MenuItem isChecked={isChecked} title={label} value={value} onSelect={onSelect} />;
};

export const FoundationSortMenu: React.FunctionComponent<TSortMenu> = ({
  sortBy,
  onSortUpdate,
}) => {
  const { translate } = useTranslation();

  return (
    <Menu
      className='max-width-[min(220px,var(--radix-popover-content-available-width))]'
      size='Small'>
      <MenuSection title={translate('Label.SortGroupsBy')}>
        {sortOptions.map((option) => (
          <SortOption
            key={option.value}
            isChecked={sortBy === option.value}
            label={translate(option.labelKey)}
            value={option.value}
            onSortUpdate={onSortUpdate}
          />
        ))}
      </MenuSection>
    </Menu>
  );
};
