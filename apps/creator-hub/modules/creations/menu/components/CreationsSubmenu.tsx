import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import { Chip } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { TGroup } from '@modules/authentication/types';
import { Asset } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import TaxonomyL1Chips from '../../avatarItem/components/TaxonomyL1Chips';
import { isAvatarItemsTab } from '../../avatarItem/utils/avatarItemsTabs';
import useEnabledSubmenuItems from '../hooks/useEnabledSubmenuItems';
import creationsMenuManager from '../implementations/CreationsMenuManager';
import type MenuItem from '../interfaces/MenuItem';
import type MenuState from '../interfaces/MenuState';

type TSubmenuChipProps = {
  submenuItem: MenuItem;
  isSelected: boolean;
  onSelect: (submenuItem: MenuItem) => void;
};

const SubmenuChip: FunctionComponent<TSubmenuChipProps> = ({
  submenuItem,
  isSelected,
  onSelect,
}) => {
  const intl = useTranslation();
  const { translate } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const handleCheckedChange = useCallback(() => {
    if (!isSelected) {
      onSelect(submenuItem);
    }
  }, [isSelected, onSelect, submenuItem]);

  const label =
    submenuItem.type === Asset.Voice
      ? tPendingTranslation(
          'Voices',
          'Plural label for Voice assets in Development Items.',
          translationKey('Label.Voices', TranslationNamespace.AssetTypes),
        )
      : translate(submenuItem.nameKey);

  return (
    <Chip
      text={label}
      size='Medium'
      variant='Standard'
      isChecked={isSelected}
      onCheckedChange={handleCheckedChange}
    />
  );
};

export type TCreationsSubmenuProps = {
  menuState: MenuState;
  onMenuStateChange: (newState: MenuState) => void;
  group: TGroup | null;
};

const CreationsSubmenu: FunctionComponent<React.PropsWithChildren<TCreationsSubmenuProps>> = ({
  menuState,
  onMenuStateChange,
  group,
}) => {
  const { translate } = useTranslation();

  const { menuItem, submenuItem: selectedSubmenuItem } = menuState;
  const onSubmenuChange = useCallback(
    (value: MenuItem) => {
      onMenuStateChange({ menuItem, submenuItem: value });
    },
    [menuItem, onMenuStateChange],
  );

  const filteredSubmenuItems = useEnabledSubmenuItems(menuState, group);

  // Avatar Items is navigated by taxonomy category rather than by its menu entries. Showcases is
  // the one entry with no category, so it keeps its own tab and joins the category row.
  const isAvatarItems = isAvatarItemsTab(creationsMenuManager.getAssetType(menuState));
  const showcasesSubmenuItem = filteredSubmenuItems.find(
    (submenuItem) => submenuItem.type === Asset.Showcase,
  );
  const showcases = useMemo(
    () =>
      showcasesSubmenuItem && {
        text: translate(showcasesSubmenuItem.nameKey),
        isSelected: selectedSubmenuItem === showcasesSubmenuItem,
        onSelect: () => onSubmenuChange(showcasesSubmenuItem),
      },
    [showcasesSubmenuItem, selectedSubmenuItem, onSubmenuChange, translate],
  );

  return (
    <div className='max-width-full max-large:padding-top-[24px]'>
      {isAvatarItems ? (
        <TaxonomyL1Chips showcases={showcases} />
      ) : (
        <fieldset
          className='flex wrap items-center gap-small stroke-none margin-none padding-none [min-inline-size:auto]'
          aria-label={translate(menuItem.nameKey)}>
          {filteredSubmenuItems.map((submenuItem) => (
            <SubmenuChip
              key={submenuItem.type}
              submenuItem={submenuItem}
              isSelected={selectedSubmenuItem === submenuItem}
              onSelect={onSubmenuChange}
            />
          ))}
        </fieldset>
      )}
    </div>
  );
};

export default CreationsSubmenu;
