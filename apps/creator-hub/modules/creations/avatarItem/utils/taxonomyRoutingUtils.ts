import { Asset } from '@modules/miscellaneous/common';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import MenuItems from '../../menu/constants/MenuConstants';

/**
 * `activeTab` value for the taxonomy-based Avatar Items view. Used on its own for the default tab
 * (All Asset Types), or with a `-{taxonomyKey}` suffix to select a specific L1 (a category
 * `webStableId`, or a synthetic key such as `classics`).
 *
 * Legacy deep links carry a plain asset type (e.g. `activeTab=TShirtAccessory`) instead; they are
 * redirected to the equivalent taxonomy tab (see {@link getLegacyAvatarItemsTab}).
 */
export const AVATAR_ITEMS_ACTIVE_TAB = 'AvatarItems';

const AVATAR_ITEMS_ACTIVE_TAB_PREFIX = `${AVATAR_ITEMS_ACTIVE_TAB}-`;

/**
 * Asset tab that backs the taxonomy view internally. A taxonomy `activeTab` carries no asset type,
 * so menu and navigation state resolve through this Avatar Items submenu entry while the taxonomy
 * chips drive the actual filtering. It is never written to the URL.
 */
export const TAXONOMY_HOST_ASSET = Asset.HairAccessory;

/** Builds the `activeTab` value for a taxonomy L1 selection, or for the default tab. */
export function buildTaxonomyActiveTab(taxonomyKey?: string): string {
  return taxonomyKey ? `${AVATAR_ITEMS_ACTIVE_TAB_PREFIX}${taxonomyKey}` : AVATAR_ITEMS_ACTIVE_TAB;
}

/** Whether the given `activeTab` query value targets the taxonomy-based view. */
export function isTaxonomyActiveTab(value: string | string[] | undefined | null): boolean {
  const raw = readQueryValue(value);
  return (
    raw === AVATAR_ITEMS_ACTIVE_TAB || (raw?.startsWith(AVATAR_ITEMS_ACTIVE_TAB_PREFIX) ?? false)
  );
}

/**
 * Extracts the L1 `taxonomyKey` from an `activeTab` query value. Returns `undefined` when the value
 * is not a taxonomy tab, or when it selects the default tab rather than a specific one; use
 * {@link isTaxonomyActiveTab} to tell those apart.
 */
export function parseTaxonomyActiveTab(
  value: string | string[] | undefined | null,
): string | undefined {
  const raw = readQueryValue(value);
  if (raw === undefined || !raw.startsWith(AVATAR_ITEMS_ACTIVE_TAB_PREFIX)) {
    return undefined;
  }
  const key = raw.slice(AVATAR_ITEMS_ACTIVE_TAB_PREFIX.length);
  return key.length > 0 ? key : undefined;
}

/**
 * L1 key for the folder-backed "All Asset Types" tab. It is not a taxonomy category, but it lives in
 * the taxonomy `activeTab` namespace so that selecting it keeps the category chips on screen.
 */
export const ALL_ASSET_TYPES_L1_KEY = 'all';

/**
 * Whether the given `activeTab` selects the folder-backed All Asset Types tab. A taxonomy tab with
 * no category key (the bare {@link AVATAR_ITEMS_ACTIVE_TAB}, or an empty suffix) selects it too,
 * since All Asset Types is the default tab.
 */
export function isAllAssetTypesActiveTab(value: string | string[] | undefined | null): boolean {
  if (!isTaxonomyActiveTab(value)) {
    return false;
  }
  const key = parseTaxonomyActiveTab(value);
  return key === undefined || key === ALL_ASSET_TYPES_L1_KEY;
}

/**
 * The asset tab a taxonomy `activeTab` resolves through. A taxonomy tab carries no asset type, so it
 * resolves through the Avatar Items host tab — except All Asset Types, which keeps its own
 * folder-backed tab while staying in the taxonomy namespace so the category chips remain on screen.
 */
export function getTaxonomyHostAsset(value: string | string[] | undefined | null): Asset {
  return isAllAssetTypesActiveTab(value) ? Asset.AllCatalogAsset : TAXONOMY_HOST_ASSET;
}

/**
 * L1 key for the "Recents" tab, which lists the creator's most recently created items across every
 * type they may upload. Like {@link ALL_ASSET_TYPES_L1_KEY} it is not a taxonomy category, but lives
 * in the taxonomy `activeTab` namespace so selecting it keeps the category chips on screen.
 */
export const RECENTS_L1_KEY = 'recents';

/**
 * `activeTab` value for Recents outside the taxonomy namespace. Recents is reachable from both
 * views, so it needs a representation in each: selecting it from the item-type view must not put
 * the URL into the taxonomy namespace, because that is what the toggle reads.
 */
export const RECENTS_ACTIVE_TAB = 'Recents';

/** Whether the given `activeTab` selects the Recents tab, in either view. */
export function isRecentsActiveTab(value: string | string[] | undefined | null): boolean {
  return (
    readQueryValue(value) === RECENTS_ACTIVE_TAB || parseTaxonomyActiveTab(value) === RECENTS_L1_KEY
  );
}

/**
 * L1 key for Avatars. Avatar looks are curated outfits rather than marketplace items, so the taxonomy
 * tree has no category for them — but that is a reason for them to have no category, not a reason for
 * the category view to make them unreachable. Keeping them in this namespace means selecting Avatars
 * stays inside the category view rather than switching back to the item-type one.
 */
export const AVATAR_LOOKS_L1_KEY = 'looks';

/** Whether the given `activeTab` selects the Avatars tab. */
export function isAvatarLooksActiveTab(value: string | string[] | undefined | null): boolean {
  return parseTaxonomyActiveTab(value) === AVATAR_LOOKS_L1_KEY;
}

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
