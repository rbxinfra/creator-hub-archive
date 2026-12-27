import { Asset } from '@modules/miscellaneous/common';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import {
  bundleTypeIdToItemTypeString,
  getItemTypeFromCategoryNode,
} from '../../itemConfiguration/utils/pricingCalculatorCategoryUtils';
import type { AvatarItemDropdown } from '../constants/avatarItemConstants';
import { AvatarMenuMap } from '../constants/avatarItemConstants';
import { isAvatarItemsTab } from './avatarItemsTabs';
import { isValidIndex } from './avatarMenuMapUtils';
import type { ProcessedCategory } from './taxonomyCategoriesUtils';
import { buildTaxonomyL2Options } from './taxonomyCategoriesUtils';
import {
  ALL_ASSET_TYPES_L1_KEY,
  AVATAR_ITEMS_ACTIVE_TAB,
  AVATAR_LOOKS_L1_KEY,
  buildTaxonomyActiveTab,
} from './taxonomyRoutingUtils';

/** The `activeTab` + `filterIndex` pair that addresses an Avatar Items selection. */
export interface AvatarItemsViewParams {
  activeTab: string;
  filterIndex: number;
}

/**
 * What a selection lists, comparable between a legacy item-type option and a taxonomy category.
 * Items are keyed by the same item type string the pricing calculator derives from a category (an
 * {@link Asset} value or a bundle info type), and looks by their look type, since they have no
 * category.
 */
type SelectionKey = string;

const lookKey = (option: AvatarItemDropdown): SelectionKey | undefined =>
  option.lookType === undefined ? undefined : `look:${option.lookType}`;

function itemTypeOptionKey(option: AvatarItemDropdown): SelectionKey | undefined {
  if (option.lookType !== undefined) {
    return lookKey(option);
  }
  if (option.assetType !== undefined) {
    return option.assetType;
  }
  if (option.bundleType !== undefined) {
    return bundleTypeIdToItemTypeString(option.bundleType);
  }
  return undefined;
}

// A category spanning several item types has no single equivalent, matching the pricing calculator.
function taxonomyOptionKey(
  category: ProcessedCategory,
  option: AvatarItemDropdown,
): SelectionKey | undefined {
  if (option.lookType !== undefined) {
    return lookKey(option);
  }
  const node = category.children.find((child) => child.webStableId === option.taxonomy);
  return node ? getItemTypeFromCategoryNode(node) : undefined;
}

const leafCategoryKey = (category: ProcessedCategory): SelectionKey | undefined =>
  getItemTypeFromCategoryNode({
    assetTypeIds: category.assetTypeIds,
    bundleTypeIds: category.bundleTypeIds,
  });

const parseFilterIndex = (filterIndex: number | undefined): number =>
  filterIndex !== undefined && Number.isInteger(filterIndex) && filterIndex > 0 ? filterIndex : 0;

const DEFAULT_VIEW_PARAMS: AvatarItemsViewParams = {
  activeTab: AVATAR_ITEMS_ACTIVE_TAB,
  filterIndex: 0,
};

/**
 * The legacy item-type tab an `activeTab` addresses, from before Avatar Items moved to taxonomy
 * categories (e.g. `activeTab=TShirtAccessory&filterIndex=2`). Undefined for anything else,
 * including Showcases, which is still its own tab.
 */
export function getLegacyAvatarItemsTab(
  activeTab: string | string[] | undefined | null,
): Asset | undefined {
  const raw = readQueryValue(activeTab);
  if (raw === undefined || !isValidEnumValue(Asset, raw)) {
    return undefined;
  }
  return raw !== Asset.Showcase && isAvatarItemsTab(raw) ? raw : undefined;
}

/**
 * Where a legacy item-type tab lands in the taxonomy view, so bookmarks keep showing the same
 * items. `filterIndex` addressed the tab's `AvatarMenuMap` options, and is resolved the way the
 * item-type view resolved it. Selections without a single-type equivalent, or whose category the
 * creator cannot see, land on the default tab.
 */
export function mapLegacyAvatarItemsTab(
  assetType: Asset,
  filterIndex: number | undefined,
  categories: ProcessedCategory[],
): AvatarItemsViewParams {
  if (assetType === Asset.AvatarLooks) {
    return { activeTab: buildTaxonomyActiveTab(AVATAR_LOOKS_L1_KEY), filterIndex: 0 };
  }
  // Folders, and Recents as their first entry, are addressed the same way in both views.
  if (assetType === Asset.AllCatalogAsset) {
    return {
      activeTab: buildTaxonomyActiveTab(ALL_ASSET_TYPES_L1_KEY),
      filterIndex: parseFilterIndex(filterIndex),
    };
  }

  const options = AvatarMenuMap[assetType] ?? [];
  const selected = options[isValidIndex(filterIndex, options) ? (filterIndex ?? 0) : 0];
  const key = selected ? itemTypeOptionKey(selected) : undefined;
  if (key === undefined) {
    return DEFAULT_VIEW_PARAMS;
  }

  for (const category of categories) {
    const l2Options = buildTaxonomyL2Options(category);
    if (l2Options.length === 0) {
      if (leafCategoryKey(category) === key) {
        return { activeTab: buildTaxonomyActiveTab(category.key), filterIndex: 0 };
      }
    } else {
      const index = l2Options.findIndex((option) => taxonomyOptionKey(category, option) === key);
      if (index >= 0) {
        return { activeTab: buildTaxonomyActiveTab(category.key), filterIndex: index };
      }
    }
  }
  return DEFAULT_VIEW_PARAMS;
}
