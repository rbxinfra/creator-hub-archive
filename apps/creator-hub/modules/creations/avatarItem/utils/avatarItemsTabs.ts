import type Asset from '@modules/miscellaneous/common/enums/Asset';
import MenuItems from '../../menu/constants/MenuConstants';

/**
 * Every tab under Avatar Items, derived from the menu definition so the two cannot drift. Includes
 * the item-type tabs that only survive as legacy deep links, as well as Showcases and All.
 */
const AVATAR_ITEMS_TAB_TYPES = new Set<Asset>(
  MenuItems.find((menuItem) => menuItem.nameKey === 'Label.AvatarItems')?.submenuItems?.map(
    (submenuItem) => submenuItem.type,
  ) ?? [],
);

/** Whether the given tab belongs to the Avatar Items section. */
export function isAvatarItemsTab(assetType: Asset): boolean {
  return AVATAR_ITEMS_TAB_TYPES.has(assetType);
}
