import Asset from '@modules/miscellaneous/common/enums/Asset';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import {
  AVATAR_ITEMS_ACTIVE_TAB,
  isRecentsActiveTab,
  isTaxonomyActiveTab,
} from '../../avatarItem/utils/taxonomyRoutingUtils';

// This module is imported by the shared URL helpers, which load on every page, so it must stay free
// of the Creations menu and its API clients. The tables below copy what the menu defines, and
// creationsSectionRoutes.test.ts fails if the two drift apart.

/**
 * The top-level Creations sections. Each one is its own page; the tabs inside a section (My or
 * Shared Experiences, avatar categories, development item types) are still addressed by
 * `activeTab` and the other query params.
 */
export enum CreationsSection {
  Experiences = 'experiences',
  ShareLinks = 'share-links',
  AvatarItems = 'avatar-items',
  DevelopmentItems = 'development-items',
  Moments = 'moments',
  Requests = 'requests',
}

export const CREATIONS_BASE_PATH = '/dashboard/creations';

export const creationsSectionPaths: Record<CreationsSection, string> = {
  [CreationsSection.Experiences]: CREATIONS_BASE_PATH,
  [CreationsSection.ShareLinks]: `${CREATIONS_BASE_PATH}/share-links`,
  [CreationsSection.AvatarItems]: `${CREATIONS_BASE_PATH}/avatar-items`,
  [CreationsSection.DevelopmentItems]: `${CREATIONS_BASE_PATH}/development-items`,
  [CreationsSection.Moments]: `${CREATIONS_BASE_PATH}/moments`,
  [CreationsSection.Requests]: `${CREATIONS_BASE_PATH}/requests`,
};

/** Every Creations section page, for allow-lists keyed on pathname. */
export const creationsSectionPathList: readonly string[] = Object.values(creationsSectionPaths);

/** The top-level menu entry each section shows. */
export const creationsSectionMenuItemTypes: Record<CreationsSection, Asset> = {
  [CreationsSection.Experiences]: Asset.Place,
  [CreationsSection.ShareLinks]: Asset.ShareLink,
  [CreationsSection.AvatarItems]: Asset.TShirt,
  [CreationsSection.DevelopmentItems]: Asset.Decal,
  [CreationsSection.Moments]: Asset.Moments,
  [CreationsSection.Requests]: Asset.AssetPermissionRequests,
};

const allCreationsSections: readonly CreationsSection[] = Object.values(CreationsSection);

const sectionByMenuItemType = new Map<Asset, CreationsSection>(
  allCreationsSections.map((section) => [creationsSectionMenuItemTypes[section], section]),
);

/** Every asset type the menu can select, by the section of the top-level entry it sits under. */
const sectionAssetTypes: Record<CreationsSection, readonly Asset[]> = {
  [CreationsSection.Experiences]: [Asset.Place, Asset.MyExperiences, Asset.SharedExperiences],
  [CreationsSection.ShareLinks]: [Asset.ShareLink],
  [CreationsSection.AvatarItems]: [
    Asset.TShirt,
    Asset.Hat,
    Asset.HairAccessory,
    Asset.TShirtAccessory,
    Asset.EyeMakeup,
    Asset.AvatarBackground,
    Asset.AvatarLooks,
    Asset.Showcase,
    Asset.EmoteAnimation,
    Asset.AllCatalogAsset,
  ],
  [CreationsSection.DevelopmentItems]: [
    Asset.Decal,
    Asset.Image,
    Asset.Audio,
    Asset.Model,
    Asset.Mesh,
    Asset.MeshPart,
    Asset.Plugin,
    Asset.Animation,
    Asset.Video,
    Asset.TextDocument,
    Asset.Voice,
  ],
  [CreationsSection.Moments]: [Asset.Moments],
  [CreationsSection.Requests]: [Asset.AssetPermissionRequests],
};

const sectionByAssetType = new Map<Asset, CreationsSection>(
  allCreationsSections.flatMap((section) =>
    sectionAssetTypes[section].map((assetType): [Asset, CreationsSection] => [assetType, section]),
  ),
);

/** The section whose top-level menu entry is `menuItemType`. */
export function getCreationsSectionForMenuItemType(menuItemType: Asset): CreationsSection {
  return sectionByMenuItemType.get(menuItemType) ?? CreationsSection.Experiences;
}

/**
 * The section an `activeTab` value belongs to, or `undefined` when it names no known tab. Covers
 * the taxonomy and Recents tabs, and the item-type tabs that older Avatar Items links carry.
 */
export function getCreationsSectionForActiveTab(
  activeTab: string | string[] | undefined | null,
): CreationsSection | undefined {
  const raw = readQueryValue(activeTab);
  if (raw === undefined) {
    return undefined;
  }
  if (isTaxonomyActiveTab(raw) || isRecentsActiveTab(raw)) {
    return CreationsSection.AvatarItems;
  }
  return isValidEnumValue(Asset, raw) ? sectionByAssetType.get(raw) : undefined;
}

/** The section a page pathname belongs to, or `undefined` when it is not a section page. */
export function getCreationsSectionForPathname(
  pathname: string | undefined,
): CreationsSection | undefined {
  const normalized =
    pathname && pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return allCreationsSections.find((section) => creationsSectionPaths[section] === normalized);
}

export type TCreationsQuery = Record<string, string | number | undefined>;

/**
 * The query a section opens with. Avatar Items and Development Items read their tab straight from
 * the URL, so a bare section URL is filled in with these; the other sections need no query.
 */
const creationsSectionDefaultQueries: Record<CreationsSection, TCreationsQuery> = {
  [CreationsSection.Experiences]: {},
  [CreationsSection.ShareLinks]: {},
  [CreationsSection.AvatarItems]: { activeTab: AVATAR_ITEMS_ACTIVE_TAB, filterIndex: 0 },
  [CreationsSection.DevelopmentItems]: {
    // The first Development Items tab, and DevelopmentItemsAssetTypeFilter.All.
    activeTab: Asset.Model,
    inventoryAssetTypes: 'All',
  },
  [CreationsSection.Moments]: {},
  [CreationsSection.Requests]: {},
};

export function getCreationsSectionDefaultQuery(section: CreationsSection): TCreationsQuery {
  return creationsSectionDefaultQueries[section];
}

/**
 * The `activeTab` a section behaves as when the URL carries none. `undefined` for Experiences,
 * which already defaults to My Experiences.
 */
export function getCreationsSectionDefaultActiveTab(section: CreationsSection): string | undefined {
  const defaultActiveTab = getCreationsSectionDefaultQuery(section).activeTab;
  if (defaultActiveTab !== undefined) {
    return String(defaultActiveTab);
  }
  return section === CreationsSection.Experiences
    ? undefined
    : creationsSectionMenuItemTypes[section];
}

const toQueryString = (query: TCreationsQuery): string => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  });
  return params.toString();
};

/**
 * A Creations URL for the given query, on the page of the section its `activeTab` belongs to.
 * Unknown or missing tabs land on Experiences. `activeTab` is dropped when it only repeats a
 * section that has no tabs of its own: Share Links, Moments, and Requests.
 */
export function buildCreationsUrl(query: TCreationsQuery = {}): string {
  const activeTab = query.activeTab === undefined ? undefined : String(query.activeTab);
  const section = getCreationsSectionForActiveTab(activeTab) ?? CreationsSection.Experiences;
  // Only sections without tabs of their own; Development Items' top-level type is also its Decals tab.
  const isSectionOnlyTab =
    section !== CreationsSection.Experiences &&
    getCreationsSectionDefaultQuery(section).activeTab === undefined &&
    activeTab === creationsSectionMenuItemTypes[section];
  const queryString = toQueryString(isSectionOnlyTab ? { ...query, activeTab: undefined } : query);
  const path = creationsSectionPaths[section];
  return queryString ? `${path}?${queryString}` : path;
}

/** The landing URL of a section, keeping the active group. */
export function getCreationsSectionHref(section: CreationsSection, groupId?: string | number) {
  const queryString = toQueryString({
    groupId,
    ...getCreationsSectionDefaultQuery(section),
  });
  const path = creationsSectionPaths[section];
  return queryString ? `${path}?${queryString}` : path;
}
