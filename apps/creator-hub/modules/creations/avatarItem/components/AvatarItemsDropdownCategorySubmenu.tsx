import type { FunctionComponent } from 'react';
import React, { useState, useEffect, useRef } from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { Asset } from '@modules/miscellaneous/common';
import { Item } from '@modules/miscellaneous/common';
import type { AvatarItemDropdown, BundleType } from '../constants/avatarItemConstants';
import { isValidIndex } from '../utils/avatarMenuMapUtils';

interface DropdownInputs {
  selectionValue: string;
  label: string;
  listOfInputs: string[];
  onValueChange: (value: string) => void;
  disabled?: boolean;
  dropdownOptions?: AvatarItemDropdown[];
}

const DropdownField: FunctionComponent<React.PropsWithChildren<DropdownInputs>> = ({
  selectionValue,
  label,
  listOfInputs,
  onValueChange,
  disabled,
  dropdownOptions,
}) => {
  const { translate } = useTranslation();
  return (
    <div className='width-full'>
      <Dropdown
        label={label}
        placeholder={label}
        size='Large'
        isDisabled={disabled}
        value={selectionValue}
        onValueChange={onValueChange}>
        <Menu>
          {listOfInputs.map((key) => {
            const option = dropdownOptions?.find(
              (opt) => (opt.isFolder === true && opt.folderId === key) || opt.nameKey === key,
            );

            if (!option) {
              return null;
            }

            const shouldSkipTranslation = option.skipTranslation;
            const displayText = option.nameKey;

            return (
              <MenuItem
                key={key}
                value={key}
                title={shouldSkipTranslation ? displayText : translate(displayText)}
              />
            );
          })}
        </Menu>
      </Dropdown>
    </div>
  );
};

export interface CreationsDropdownCategorySubmenuProps {
  dropdownTitle: string;
  dropdownOptions: AvatarItemDropdown[] | undefined;
  filterIndex: number;
  isFolderMode: boolean;
  onMenuStateChange: (newDropdownOption: AvatarItemDropdown) => void;
  allowedAssetTypes?: Set<Asset>;
  allowedBundleTypes?: Set<BundleType>;
}

const CreationsDropdownCategorySubmenu: FunctionComponent<
  React.PropsWithChildren<CreationsDropdownCategorySubmenuProps>
> = ({
  dropdownTitle,
  dropdownOptions,
  filterIndex,
  isFolderMode,
  onMenuStateChange,
  allowedAssetTypes,
  allowedBundleTypes,
}) => {
  const { translate } = useTranslation();
  const [dropdownCategorySubmenuType, setDropdownCategorySubmenuType] = useState('');
  const lastFilterIndex = useRef(filterIndex);

  function getDropdownKeys() {
    const keys = [] as string[];
    if (!dropdownOptions) {
      return keys;
    }
    if (isFolderMode) {
      dropdownOptions.forEach((submenuItem) => {
        // Folders do not have unique names, so we use folderId
        const key =
          submenuItem.isFolder && submenuItem.folderId ? submenuItem.folderId : submenuItem.nameKey;
        keys.push(key);
      });
      return keys;
    }
    const filterBundles = (allowedBundleTypes?.size ?? 0) > 0;
    const filterAssets = (allowedAssetTypes?.size ?? 0) > 0;
    dropdownOptions.forEach((submenuItem) => {
      if (
        filterBundles &&
        submenuItem.itemType === Item.Bundle &&
        submenuItem.bundleType !== undefined &&
        !allowedBundleTypes?.has(submenuItem.bundleType)
      ) {
        return;
      }
      if (
        filterAssets &&
        submenuItem.assetType !== undefined &&
        !allowedAssetTypes?.has(submenuItem.assetType)
      ) {
        return;
      }
      const key =
        submenuItem.isFolder && submenuItem.folderId ? submenuItem.folderId : submenuItem.nameKey;
      keys.push(key);
    });
    return keys;
  }

  useEffect(() => {
    const initialIndex = isValidIndex(filterIndex, dropdownOptions) ? filterIndex : 0;
    if (dropdownOptions && dropdownOptions[initialIndex]) {
      const initialOption = dropdownOptions[initialIndex];
      const initialValue =
        initialOption.isFolder && initialOption.folderId
          ? initialOption.folderId
          : initialOption.nameKey;

      if (isFolderMode) {
        const currentSelectionExists =
          dropdownCategorySubmenuType &&
          dropdownOptions.find((item) => {
            if (item.folderId) {
              return item.folderId === dropdownCategorySubmenuType;
            }
            return item.nameKey === dropdownCategorySubmenuType;
          });

        // Update if selection doesn't exist OR if filterIndex changed externally (e.g. folder creation)
        if (!currentSelectionExists || lastFilterIndex.current !== filterIndex) {
          setDropdownCategorySubmenuType(initialValue);
          lastFilterIndex.current = filterIndex;
        }
      } else if (
        !dropdownCategorySubmenuType ||
        dropdownOptions.findIndex((item) => item.nameKey === dropdownCategorySubmenuType) !==
          initialIndex
      ) {
        // oxlint-disable-next-line react/set-state-in-effect -- pre-existing EffectSetState pattern
        setDropdownCategorySubmenuType(initialValue);
      }
    }
  }, [dropdownOptions, filterIndex, dropdownCategorySubmenuType, isFolderMode]);

  function onDropdownSelect(value: string) {
    if (dropdownOptions) {
      const selectedCategorySubmenu = dropdownOptions.find(
        (submenuItem) =>
          (submenuItem.isFolder === true && submenuItem.folderId === value) ||
          submenuItem.nameKey === value,
      );
      if (selectedCategorySubmenu) {
        onMenuStateChange(selectedCategorySubmenu);
      }
    }
  }

  return (
    <div className='flex items-center margin-bottom-medium'>
      <div className={isFolderMode ? '[width:50%]' : '[width:25%]'}>
        <DropdownField
          selectionValue={dropdownCategorySubmenuType}
          label={
            isFolderMode
              ? translate(dropdownTitle)
              : translate('Label.CategoryType', {
                  categoryNameSingular: translate(dropdownTitle),
                })
          }
          listOfInputs={getDropdownKeys()}
          dropdownOptions={dropdownOptions}
          onValueChange={(value) => {
            setDropdownCategorySubmenuType(value);
            onDropdownSelect(value);
          }}
        />
      </div>
    </div>
  );
};

export default CreationsDropdownCategorySubmenu;
