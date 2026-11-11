import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { Chip } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import useTaxonomySelection from '../hooks/useTaxonomySelection';
import { taxonomyOptionLabel } from '../utils/taxonomyCategoriesUtils';
import {
  ALL_ASSET_TYPES_L1_KEY,
  AVATAR_LOOKS_L1_KEY,
  buildTaxonomyActiveTab,
  isAllAssetTypesActiveTab,
  isAvatarLooksActiveTab,
} from '../utils/taxonomyRoutingUtils';

export interface TaxonomyL1ChipsProps {
  /**
   * The Showcases chip, when the creator can see Showcases. It has no taxonomy category and keeps
   * its own tab, so the caller owns its navigation.
   */
  showcases?: {
    text: string;
    isSelected: boolean;
    onSelect: () => void;
  };
}

/**
 * Top-level taxonomy categories, rendered inline with the Avatar Items toolbar controls. Selection
 * lives in the `activeTab` query param so it is shareable and survives navigation.
 */
const TaxonomyL1Chips: FunctionComponent<TaxonomyL1ChipsProps> = ({ showcases }) => {
  const { translate } = useTranslation();
  const [{ activeTab }, setActiveTabParams] = useQueryParams(['activeTab', 'filterIndex']);
  // Shared with the grid so the chips and the listing can never disagree about which L1 is active.
  const { l1Options, activeL1Key, isLoading } = useTaxonomySelection(true);

  const isAllTab = isAllAssetTypesActiveTab(activeTab);
  const isAvatarLooksTab = isAvatarLooksActiveTab(activeTab);

  const handleSelect = useCallback(
    (taxonomyKey?: string) => {
      if (!taxonomyKey) {
        return;
      }
      setActiveTabParams({ activeTab: buildTaxonomyActiveTab(taxonomyKey), filterIndex: 0 });
    },
    [setActiveTabParams],
  );

  // "All Asset Types" is folder-backed rather than a taxonomy category. It still lives in the
  // taxonomy activeTab namespace so the chip row stays on screen and the tab remains reachable.
  const handleSelectAll = useCallback(() => {
    setActiveTabParams({
      activeTab: buildTaxonomyActiveTab(ALL_ASSET_TYPES_L1_KEY),
      filterIndex: 0,
    });
  }, [setActiveTabParams]);

  // Avatar looks have no taxonomy category, but they stay in this namespace so selecting them keeps
  // the category view rather than dropping back to the item-type one.
  const handleSelectAvatarLooks = useCallback(() => {
    setActiveTabParams({
      activeTab: buildTaxonomyActiveTab(AVATAR_LOOKS_L1_KEY),
      filterIndex: 0,
    });
  }, [setActiveTabParams]);

  const isShowcasesSelected = showcases?.isSelected ?? false;
  const onSelectShowcases = showcases?.onSelect;
  const handleSelectShowcases = useCallback(() => {
    if (!isShowcasesSelected) {
      onSelectShowcases?.();
    }
  }, [isShowcasesSelected, onSelectShowcases]);

  const categoriesLabel = translate('Label.Categories');

  // Hidden while the tree loads so the categories do not pop in between the other chips — except on
  // All Asset Types and Showcases, which do not need the tree. Once loading ends the row always
  // renders: it is the only Avatar Items navigation, so if the tree failed, Avatars, Showcases and
  // All Asset Types must stay reachable.
  if (isLoading && !isAllTab && !isShowcasesSelected) {
    return null;
  }

  // Chip announces its state through `aria-pressed`, so these are labelled toggle buttons in a
  // group rather than a tablist: `aria-selected` is not valid on a button that is already pressed.
  return (
    <fieldset
      className='flex wrap items-center gap-small stroke-none margin-none padding-none [min-inline-size:auto]'
      aria-label={categoriesLabel}>
      {/* First, as in the item-type submenu. */}
      <Chip
        text={translate('Label.Avatars')}
        size='Medium'
        variant='Standard'
        isChecked={isAvatarLooksTab}
        onCheckedChange={handleSelectAvatarLooks}
      />
      {l1Options.map((option) => (
        <Chip
          key={option.taxonomyKey ?? option.nameKey}
          text={taxonomyOptionLabel(option, translate)}
          size='Medium'
          variant='Standard'
          isChecked={option.taxonomyKey === activeL1Key}
          onCheckedChange={() => handleSelect(option.taxonomyKey)}
        />
      ))}
      {showcases && (
        <Chip
          text={showcases.text}
          size='Medium'
          variant='Standard'
          isChecked={isShowcasesSelected}
          onCheckedChange={handleSelectShowcases}
        />
      )}
      <Chip
        text={translate('Label.AllAssetTypes')}
        size='Medium'
        variant='Standard'
        isChecked={isAllTab}
        onCheckedChange={handleSelectAll}
      />
    </fieldset>
  );
};

export default TaxonomyL1Chips;
