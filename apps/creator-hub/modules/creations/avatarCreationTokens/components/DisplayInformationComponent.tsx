import type { FC } from 'react';
import React, { useMemo } from 'react';
import { Dropdown, Menu, MenuItem, TextArea, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Asset } from '@modules/miscellaneous/common';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { BundleType } from '../../avatarItem/constants/avatarItemConstants';
import type {
  TAvatarCreationTokenDisplayInformation,
  TItemTypeMetadata,
} from '../constants/AvatarCreationTokenConstants';
import { MakeupGroup } from '../constants/AvatarCreationTokenConstants';
import { descriptionMaxLength, getEnabledMakeupTypes, nameMaxLength } from '../utils/formHelpers';

const assetTypeValues: string[] = Object.values(Asset);
const isAsset = (value: string): value is Asset => assetTypeValues.includes(value);

export type TDisplayInformationComponentProps = {
  onChange: (inputs: TAvatarCreationTokenDisplayInformation) => void;
  value: TAvatarCreationTokenDisplayInformation;
  isItemTypeDisabled?: boolean;
  allowMakeupGroup?: boolean;
  enabledItemTypes: Set<Asset | BundleType>;
  enabledItemTypesMetadata: { [key: string]: TItemTypeMetadata };
  /** Leaves room for whatever is appended to the name of each token created. */
  maxNameLength?: number;
};

const DisplayInformationComponent: FC<
  React.PropsWithChildren<TDisplayInformationComponentProps>
> = ({
  onChange,
  value,
  isItemTypeDisabled = false,
  allowMakeupGroup = false,
  enabledItemTypes,
  enabledItemTypesMetadata,
  maxNameLength = nameMaxLength,
}) => {
  const { name, description, itemType } = value;

  const handleValueChange = (newValues: TAvatarCreationTokenDisplayInformation) => {
    onChange(newValues);
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    const newName = e.target.value;
    handleValueChange({ ...value, name: newName });
  };

  const handleDescriptionChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    const newDescription = e.target.value;
    handleValueChange({ ...value, description: newDescription });
  };

  const enabledMakeupTypes = useMemo(
    () => getEnabledMakeupTypes(enabledItemTypes),
    [enabledItemTypes],
  );
  const makeupTypeSet = useMemo(
    () => new Set<Asset | BundleType>(enabledMakeupTypes),
    [enabledMakeupTypes],
  );
  const showMakeupGroup = allowMakeupGroup && enabledMakeupTypes.length > 0;

  const handleEnabledItemTypeChange = (selectedType: string) => {
    if (selectedType === MakeupGroup) {
      handleValueChange({ ...value, itemType: MakeupGroup, makeupAssetTypes: enabledMakeupTypes });
      return;
    }
    const bundleType = Number(selectedType);
    let newItemType: Asset | BundleType = BundleType.Unknown;
    if (isAsset(selectedType)) {
      newItemType = selectedType;
    } else if (isValidEnumValue(BundleType, bundleType)) {
      newItemType = bundleType;
    }
    handleValueChange({ ...value, itemType: newItemType, makeupAssetTypes: [] });
  };

  const { translate } = useTranslation();

  const itemTypeMenuItems = useMemo(() => {
    const individualTypes = Array.from(enabledItemTypes).filter(
      (key) => !showMakeupGroup || !makeupTypeSet.has(key),
    );
    const items = individualTypes.map((key) => (
      <MenuItem
        key={String(key)}
        value={String(key)}
        title={translate(enabledItemTypesMetadata[key].displayName)}
      />
    ));
    if (showMakeupGroup) {
      items.push(
        <MenuItem key={MakeupGroup} value={MakeupGroup} title={translate('Label.Makeup')} />,
      );
    }
    return items;
  }, [enabledItemTypes, enabledItemTypesMetadata, makeupTypeSet, showMakeupGroup, translate]);

  return (
    <div className='flex flex-col gap-xxlarge width-full'>
      <TextInput
        value={name}
        isRequired
        id='name'
        label={translate('Label.Name')}
        helperText={`${name.length}/${maxNameLength}`}
        hasError={name.length > maxNameLength}
        onChange={handleNameChange}
        className='width-full'
        size='Large'
      />
      <TextArea
        value={description}
        required
        rows={6}
        id='description'
        label={translate('Label.Description')}
        helperText={`${description.length}/${descriptionMaxLength}`}
        hasError={description.length > descriptionMaxLength}
        onChange={handleDescriptionChange}
        className='width-full'
        textareaClassName='[resize:none]'
        size='Large'
      />
      <Dropdown
        label={translate('Label.ItemType')}
        placeholder={translate('Label.ItemType')}
        size='Large'
        className='width-full'
        value={itemType != null ? String(itemType) : undefined}
        isDisabled={isItemTypeDisabled}
        onValueChange={handleEnabledItemTypeChange}>
        <Menu>{itemTypeMenuItems}</Menu>
      </Dropdown>
    </div>
  );
};

export default DisplayInformationComponent;
