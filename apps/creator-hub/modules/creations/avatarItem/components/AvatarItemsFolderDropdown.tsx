import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { AvatarItemDropdown } from '../constants/avatarItemConstants';

// Folders do not have unique names, so they are keyed by folderId.
const getOptionKey = (option: AvatarItemDropdown) =>
  option.isFolder && option.folderId ? option.folderId : option.nameKey;

export interface AvatarItemsFolderDropdownProps {
  dropdownOptions: AvatarItemDropdown[];
  /** Index of the selected option; the caller owns it (it lives in the URL). */
  selectedIndex: number;
  onMenuStateChange: (newDropdownOption: AvatarItemDropdown) => void;
}

/** Picks the folder (or Recents) that the All Asset Types grid lists. */
const AvatarItemsFolderDropdown: FunctionComponent<
  React.PropsWithChildren<AvatarItemsFolderDropdownProps>
> = ({ dropdownOptions, selectedIndex, onMenuStateChange }) => {
  const { translate } = useTranslation();
  const selectedOption = dropdownOptions[selectedIndex];

  const handleValueChange = useCallback(
    (value: string) => {
      const option = dropdownOptions.find((candidate) => getOptionKey(candidate) === value);
      if (option) {
        onMenuStateChange(option);
      }
    },
    [dropdownOptions, onMenuStateChange],
  );

  const label = translate('Label.Folder');
  return (
    <div className='flex items-center margin-bottom-medium'>
      <div className='[width:50%]'>
        <Dropdown
          label={label}
          placeholder={label}
          size='Large'
          value={selectedOption ? getOptionKey(selectedOption) : ''}
          onValueChange={handleValueChange}>
          <Menu>
            {dropdownOptions.map((option) => (
              <MenuItem
                key={getOptionKey(option)}
                value={getOptionKey(option)}
                title={option.skipTranslation ? option.nameKey : translate(option.nameKey)}
              />
            ))}
          </Menu>
        </Dropdown>
      </div>
    </div>
  );
};

export default AvatarItemsFolderDropdown;
