import type { FunctionComponent } from 'react';
import React from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { AvatarItemDropdown } from '../constants/avatarItemConstants';
import { taxonomyOptionLabel, taxonomyOptionValue } from '../utils/taxonomyCategoriesUtils';

export interface TaxonomyCategorySelectorProps {
  /** Sub-categories (L2) for the active L1; empty when the L1 has no children. */
  l2Options: AvatarItemDropdown[];
  /** Display name of the active L1, used to label the sub-selector (e.g. "Body Type"). */
  categoryName?: string;
  /** Identifier of the sub-category currently applied to the grid (see `taxonomyOptionValue`). */
  selectedOptionValue?: string;
  onSelectL2: (option: AvatarItemDropdown) => void;
  isLoading?: boolean;
}

/**
 * Sub-category selector for the active taxonomy L1. The L1 chips themselves live in the Avatar
 * Items toolbar (see TaxonomyL1Chips).
 */
const TaxonomyCategorySelector: FunctionComponent<
  React.PropsWithChildren<TaxonomyCategorySelectorProps>
> = ({ l2Options, categoryName, selectedOptionValue, onSelectL2, isLoading }) => {
  const { translate } = useTranslation();

  if (isLoading) {
    return (
      <div className='flex items-center margin-bottom-[24px]'>
        <span className='text-body-large'>{translate('Label.Loading')}</span>
      </div>
    );
  }

  const l2Value = l2Options.some((option) => taxonomyOptionValue(option) === selectedOptionValue)
    ? selectedOptionValue
    : (l2Options[0] && taxonomyOptionValue(l2Options[0])) || '';

  if (l2Options.length === 0) {
    return null;
  }

  const categoryLabel = translate('Label.CategoryType', {
    categoryNameSingular: categoryName ?? '',
  });

  // Mirrors the item-type sub-selector: a labelled, quarter-width dropdown.
  return (
    <div className='flex items-center margin-bottom-[24px]'>
      <div className='[width:25%]'>
        <Dropdown
          label={categoryLabel}
          placeholder={categoryLabel}
          size='Large'
          value={l2Value}
          onValueChange={(value) => {
            const selected = l2Options.find((option) => taxonomyOptionValue(option) === value);
            if (selected) {
              onSelectL2(selected);
            }
          }}>
          <Menu>
            {l2Options.map((option) => (
              <MenuItem
                key={taxonomyOptionValue(option)}
                value={taxonomyOptionValue(option)}
                title={taxonomyOptionLabel(option, translate)}
              />
            ))}
          </Menu>
        </Dropdown>
      </div>
    </div>
  );
};

export default TaxonomyCategorySelector;
