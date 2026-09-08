import type { FC } from 'react';
import React from 'react';
import { Dropdown, Menu, MenuItem, TextArea, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Asset } from '@modules/miscellaneous/common';
import type { BundleType } from '../../avatarItem/constants/avatarItemConstants';
import type {
  TAvatarCreationTokenDisplayInformation,
  TItemTypeMetadata,
} from '../constants/AvatarCreationTokenConstants';
import { descriptionMaxLength, nameMaxLength } from '../utils/formHelpers';

const assetTypeValues: string[] = Object.values(Asset);
const isAsset = (value: string): value is Asset => assetTypeValues.includes(value);

export type TDisplayInformationComponentProps = {
  onChange: (inputs: TAvatarCreationTokenDisplayInformation) => void;
  value: TAvatarCreationTokenDisplayInformation;
  isItemTypeDisabled?: boolean;
  enabledItemTypes: Set<Asset | BundleType>;
  enabledItemTypesMetadata: { [key: string]: TItemTypeMetadata };
};

const DisplayInformationComponent: FC<
  React.PropsWithChildren<TDisplayInformationComponentProps>
> = ({
  onChange,
  value,
  isItemTypeDisabled = false,
  enabledItemTypes,
  enabledItemTypesMetadata,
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

  const handleEnabledItemTypeChange = (selectedType: string) => {
    const newItemType = isAsset(selectedType) ? selectedType : Number(selectedType);
    handleValueChange({ ...value, itemType: newItemType });
  };

  const { translate } = useTranslation();

  return (
    <div className='flex flex-col gap-xxlarge width-full'>
      <TextInput
        value={name}
        isRequired
        id='name'
        label={translate('Label.Name')}
        helperText={`${name.length}/${nameMaxLength}`}
        hasError={name.length > nameMaxLength}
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
        <Menu>
          {Array.from(enabledItemTypes).map((key) => (
            <MenuItem
              key={String(key)}
              value={String(key)}
              title={translate(enabledItemTypesMetadata[key].displayName)}
            />
          ))}
        </Menu>
      </Dropdown>
    </div>
  );
};

export default DisplayInformationComponent;
