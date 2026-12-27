import type { FC, ReactNode } from 'react';
import React, { useState } from 'react';
import type { TCheckboxCheckState } from '@rbx/foundation-ui';
import { Checkbox, IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { Asset } from '@modules/miscellaneous/common';
/** One makeup type the creator may check, with its label already translated. */
export type TMakeupTypeOption = {
  assetType: Asset;
  displayName: string;
};

export type TMakeupTypeSelectorProps = {
  makeupTypes: TMakeupTypeOption[];
  selectedMakeupTypes: Asset[];
  onChange: (selectedMakeupTypes: Asset[]) => void;
  /** Renders the pricing a checked makeup type expands to. */
  renderItemTypeDetails?: (assetType: Asset) => ReactNode;
};

const MakeupTypeSelector: FC<React.PropsWithChildren<TMakeupTypeSelectorProps>> = ({
  makeupTypes,
  selectedMakeupTypes,
  onChange,
  renderItemTypeDetails,
}) => {
  const { translate } = useTranslation();
  const [expandedMakeupTypes, setExpandedMakeupTypes] = useState<Asset[]>([]);

  const handleMakeupTypeChange = (assetType: Asset) => (isChecked: TCheckboxCheckState) => {
    const selected =
      isChecked === true
        ? [...selectedMakeupTypes, assetType]
        : selectedMakeupTypes.filter((selectedType) => selectedType !== assetType);
    onChange(
      makeupTypes
        .map((makeupType) => makeupType.assetType)
        .filter((enabledType) => selected.includes(enabledType)),
    );
  };

  const toggleExpandedMakeupType = (assetType: Asset) => () => {
    setExpandedMakeupTypes((expanded) =>
      expanded.includes(assetType)
        ? expanded.filter((expandedType) => expandedType !== assetType)
        : [...expanded, assetType],
    );
  };

  return (
    <div className='flex flex-col' data-testid='makeupTypeSelector'>
      <div className='text-heading-small [margin-bottom:20px]'>{translate('Label.MakeupType')}</div>
      <div className='flex flex-col gap-small'>
        {makeupTypes.map(({ assetType, displayName }) => {
          const isChecked = selectedMakeupTypes.includes(assetType);
          const isExpanded = isChecked && expandedMakeupTypes.includes(assetType);

          return (
            <div key={assetType} className='flex flex-col'>
              <div className='flex items-center gap-xsmall'>
                {renderItemTypeDetails !== undefined ? (
                  <IconButton
                    icon={
                      isExpanded
                        ? 'icon-filled-chevron-large-down'
                        : 'icon-filled-chevron-large-right'
                    }
                    ariaLabel={translate('Label.ShowItemTypePricing', { type: displayName })}
                    aria-expanded={isExpanded}
                    size='XSmall'
                    variant='Utility'
                    isDisabled={!isChecked}
                    onClick={toggleExpandedMakeupType(assetType)}
                  />
                ) : null}
                <Checkbox
                  label={displayName}
                  size='Small'
                  placement='Start'
                  isChecked={isChecked}
                  onCheckedChange={handleMakeupTypeChange(assetType)}
                />
              </div>
              {isExpanded && renderItemTypeDetails !== undefined ? (
                <div className='[margin-left:28px]'>{renderItemTypeDetails(assetType)}</div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MakeupTypeSelector;
