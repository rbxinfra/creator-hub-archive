import {
  AssetTypeOrCategory as CreatorInventoryApiAssetTypeOrCategory,
  AssetVersionStatus as CreatorInventoryApiAssetVersionStatus,
  ModerationState as CreatorInventoryApiModerationState,
  State as CreatorInventoryApiState,
} from '@rbx/client-creator-inventory-api/v1';
import type {
  AssetTypeOrCategory as CreatorInventoryApiAssetTypeOrCategoryValue,
  SearchCreatorInventoryItemsFilter,
} from '@rbx/client-creator-inventory-api/v1';
import type {
  CreatorInventoryItem,
  CreatorInventoryOrderBy,
  CreatorInventoryScope,
  CreatorInventorySource,
} from '@modules/clients/creatorInventory';
import {
  CreatorInventoryAssetType,
  CreatorInventoryScopeType,
  CreatorInventorySourceType,
} from '@modules/clients/creatorInventory';
import { Asset } from '@modules/miscellaneous/common';

export enum DevelopmentItemsSourceFilter {
  All = 'All',
}

export enum DevelopmentItemsAssetTypeFilter {
  All = 'All',
}

export enum DevelopmentItemsStatusFilter {
  Archived = 'archived',
}

// TODO: Add sharing when the Inventory API's new search index supports it.

export enum DevelopmentItemsSort {
  CreatedNewest = 'created_desc',
  CreatedOldest = 'created_asc',
  UpdatedNewest = 'updated_desc',
  UpdatedOldest = 'updated_asc',
}

export const DEFAULT_DEVELOPMENT_ITEMS_SORT = DevelopmentItemsSort.CreatedNewest;

export const developmentItemsSortOptions = [
  DevelopmentItemsSort.UpdatedNewest,
  DevelopmentItemsSort.UpdatedOldest,
  DevelopmentItemsSort.CreatedNewest,
  DevelopmentItemsSort.CreatedOldest,
] as const;

const sortToOrderBy: Record<DevelopmentItemsSort, CreatorInventoryOrderBy | undefined> = {
  [DevelopmentItemsSort.CreatedNewest]: 'createTime desc',
  [DevelopmentItemsSort.CreatedOldest]: 'createTime',
  [DevelopmentItemsSort.UpdatedNewest]: 'updateTime desc',
  [DevelopmentItemsSort.UpdatedOldest]: 'updateTime',
};

export type DevelopmentItemsSortColumn = 'created' | 'updated';

const columnSorts: Record<
  DevelopmentItemsSortColumn,
  { ascending: DevelopmentItemsSort; descending: DevelopmentItemsSort }
> = {
  created: {
    ascending: DevelopmentItemsSort.CreatedOldest,
    descending: DevelopmentItemsSort.CreatedNewest,
  },
  updated: {
    ascending: DevelopmentItemsSort.UpdatedOldest,
    descending: DevelopmentItemsSort.UpdatedNewest,
  },
};

export const getDevelopmentItemsColumnSortDirection = (
  sort: DevelopmentItemsSort,
  column: DevelopmentItemsSortColumn,
): 'ascending' | 'descending' | 'none' => {
  if (sort === columnSorts[column].ascending) {
    return 'ascending';
  }
  return sort === columnSorts[column].descending ? 'descending' : 'none';
};

/** Clicking the sorted column flips its direction; another column starts with newest first. */
export const getNextDevelopmentItemsColumnSort = (
  sort: DevelopmentItemsSort,
  column: DevelopmentItemsSortColumn,
): DevelopmentItemsSort =>
  sort === columnSorts[column].descending
    ? columnSorts[column].ascending
    : columnSorts[column].descending;

export type DevelopmentItemsAssetTypeSelection =
  | CreatorInventoryAssetType
  | DevelopmentItemsAssetTypeFilter;

export type DevelopmentItemsAssetTypesSelection = readonly CreatorInventoryAssetType[];

export type DevelopmentItemsInventorySource = Exclude<
  CreatorInventorySourceType,
  typeof CreatorInventorySourceType.Invalid
>;

export type DevelopmentItemsSourceSelection =
  | DevelopmentItemsSourceFilter
  | DevelopmentItemsInventorySource;

export type DevelopmentItemsView = 'grid' | 'list';

export type DevelopmentItemsInventoryItem = {
  id: string;
  assetId: number;
  assetType?: CreatorInventoryAssetType;
  created?: Date;
  creatorName?: string;
  isPackage: boolean;
  moderationState?: 'Approved' | 'Rejected' | 'Reviewing';
  name: string;
  sources: DevelopmentItemsInventorySource[];
  state?: 'Active' | 'Archived';
  updated?: Date;
  revisionId?: number;
  versionStatus?: 'Draft' | 'Published';
};

const ungatedDevelopmentItemsAssetTypes = [
  CreatorInventoryAssetType.Model,
  CreatorInventoryAssetType.Plugin,
  CreatorInventoryAssetType.Audio,
  CreatorInventoryAssetType.Decal,
  CreatorInventoryAssetType.Image,
  CreatorInventoryAssetType.Video,
  CreatorInventoryAssetType.Mesh,
  CreatorInventoryAssetType.MeshPart,
  CreatorInventoryAssetType.Animation,
] as const;

// TextDocument (asset type 93) is behind the `isTextDocumentEnabled` flag. It maps to
// TextDocument — never Text, which is the unrelated legacy Text type (7).
// Voice (asset type 98) is behind the `isVoiceAssetEnabled` flag.
const allDevelopmentItemsAssetTypes = [
  ...ungatedDevelopmentItemsAssetTypes,
  CreatorInventoryAssetType.TextDocument,
  CreatorInventoryAssetType.Voice,
] as const;

// Mirrors the legacy `allowedAssetTypesForDirectArchiving`, minus the experience types, which are
// not development items. Every other type can only be archived through its composite asset.
const directlyArchivableDevelopmentItemsAssetTypes = new Set<CreatorInventoryAssetType>([
  CreatorInventoryAssetType.Audio,
  CreatorInventoryAssetType.Decal,
  CreatorInventoryAssetType.MeshPart,
  CreatorInventoryAssetType.TextDocument,
  CreatorInventoryAssetType.Video,
]);

// Viewing archived inventory is a separate capability from directly changing archive state.
// Images are archived through their associated Decals, but the legacy UI still allowed creators to
// browse those archived Images. Meshes were not included in the legacy archived view.
const archivedViewDevelopmentItemsAssetTypes = new Set<CreatorInventoryAssetType>([
  ...directlyArchivableDevelopmentItemsAssetTypes,
  CreatorInventoryAssetType.Image,
]);

const developmentItemsAssetTypeSet = new Set<string>(allDevelopmentItemsAssetTypes);
const textDocumentAssetTypeSet = new Set<string>([CreatorInventoryAssetType.TextDocument]);
const voiceAssetTypeSet = new Set<string>([CreatorInventoryAssetType.Voice]);
const developmentItemsSourceSet = new Set<string>([
  DevelopmentItemsSourceFilter.All,
  CreatorInventorySourceType.Created,
  CreatorInventorySourceType.Purchased,
  CreatorInventorySourceType.Shared,
]);

const developmentItemAssets = new Set<Asset>([
  Asset.Animation,
  Asset.Audio,
  Asset.Decal,
  Asset.Image,
  Asset.Mesh,
  Asset.MeshPart,
  Asset.Model,
  Asset.Plugin,
  Asset.Video,
]);

// Bridges the inventory asset type back to the shared `Asset` enum, which drives per-asset-type
// resources such as empty-state copy and illustrations.
export const developmentItemsAssetTypeToAsset: Record<CreatorInventoryAssetType, Asset> = {
  [CreatorInventoryAssetType.Animation]: Asset.Animation,
  [CreatorInventoryAssetType.Audio]: Asset.Audio,
  [CreatorInventoryAssetType.Decal]: Asset.Decal,
  [CreatorInventoryAssetType.Image]: Asset.Image,
  [CreatorInventoryAssetType.Mesh]: Asset.Mesh,
  [CreatorInventoryAssetType.MeshPart]: Asset.MeshPart,
  [CreatorInventoryAssetType.Model]: Asset.Model,
  [CreatorInventoryAssetType.Plugin]: Asset.Plugin,
  [CreatorInventoryAssetType.TextDocument]: Asset.TextDocument,
  [CreatorInventoryAssetType.Video]: Asset.Video,
  [CreatorInventoryAssetType.Voice]: Asset.Voice,
};

export const developmentItemsAssetTypeLabelKeys: Record<CreatorInventoryAssetType, string> = {
  [CreatorInventoryAssetType.Animation]: 'Label.Animations',
  [CreatorInventoryAssetType.Audio]: 'Label.Audios',
  [CreatorInventoryAssetType.Decal]: 'Label.Decals',
  [CreatorInventoryAssetType.Image]: 'Label.Images',
  [CreatorInventoryAssetType.Mesh]: 'Label.Meshes',
  [CreatorInventoryAssetType.MeshPart]: 'Label.MeshParts',
  [CreatorInventoryAssetType.Model]: 'Label.ModelsAndPackages',
  [CreatorInventoryAssetType.Plugin]: 'Label.Plugins',
  [CreatorInventoryAssetType.TextDocument]: 'Label.Text',
  [CreatorInventoryAssetType.Video]: 'Label.Videos',
  [CreatorInventoryAssetType.Voice]: 'Label.Voices',
};

export const developmentItemsItemAssetTypeLabelKeys: Record<CreatorInventoryAssetType, string> = {
  [CreatorInventoryAssetType.Animation]: 'Label.Animation',
  [CreatorInventoryAssetType.Audio]: 'Label.Audio',
  [CreatorInventoryAssetType.Decal]: 'Label.Decal',
  [CreatorInventoryAssetType.Image]: 'Label.Image',
  [CreatorInventoryAssetType.Mesh]: 'Label.Mesh',
  [CreatorInventoryAssetType.MeshPart]: 'Label.MeshPart',
  [CreatorInventoryAssetType.Model]: 'Label.Model',
  [CreatorInventoryAssetType.Plugin]: 'Label.Plugin',
  [CreatorInventoryAssetType.TextDocument]: 'Label.Text',
  [CreatorInventoryAssetType.Video]: 'Label.Video',
  [CreatorInventoryAssetType.Voice]: 'Label.Voice',
};

const assetTypeToApiAssetType: Record<
  CreatorInventoryAssetType,
  CreatorInventoryApiAssetTypeOrCategoryValue
> = {
  [CreatorInventoryAssetType.Animation]: CreatorInventoryApiAssetTypeOrCategory.Animation,
  [CreatorInventoryAssetType.Audio]: CreatorInventoryApiAssetTypeOrCategory.Audio,
  [CreatorInventoryAssetType.Decal]: CreatorInventoryApiAssetTypeOrCategory.Decal,
  [CreatorInventoryAssetType.Image]: CreatorInventoryApiAssetTypeOrCategory.Image,
  [CreatorInventoryAssetType.Mesh]: CreatorInventoryApiAssetTypeOrCategory.Mesh,
  [CreatorInventoryAssetType.MeshPart]: CreatorInventoryApiAssetTypeOrCategory.MeshPart,
  [CreatorInventoryAssetType.Model]: CreatorInventoryApiAssetTypeOrCategory.Model,
  [CreatorInventoryAssetType.Plugin]: CreatorInventoryApiAssetTypeOrCategory.Plugin,
  [CreatorInventoryAssetType.TextDocument]: CreatorInventoryApiAssetTypeOrCategory.TextDocument,
  [CreatorInventoryAssetType.Video]: CreatorInventoryApiAssetTypeOrCategory.Video,
  [CreatorInventoryAssetType.Voice]: CreatorInventoryApiAssetTypeOrCategory.Voice,
};

const normalizedAssetTypes: Record<string, CreatorInventoryAssetType> = {
  '3': CreatorInventoryAssetType.Audio,
  '10': CreatorInventoryAssetType.Model,
  '13': CreatorInventoryAssetType.Decal,
  '24': CreatorInventoryAssetType.Animation,
  '38': CreatorInventoryAssetType.Plugin,
  '40': CreatorInventoryAssetType.MeshPart,
  '62': CreatorInventoryAssetType.Video,
  '93': CreatorInventoryAssetType.TextDocument,
  '98': CreatorInventoryAssetType.Voice,
  ANIMATION: CreatorInventoryAssetType.Animation,
  AUDIO: CreatorInventoryAssetType.Audio,
  DECAL: CreatorInventoryAssetType.Decal,
  IMAGE: CreatorInventoryAssetType.Image,
  MESH: CreatorInventoryAssetType.Mesh,
  MESHPART: CreatorInventoryAssetType.MeshPart,
  MODEL: CreatorInventoryAssetType.Model,
  PLUGIN: CreatorInventoryAssetType.Plugin,
  TEXTDOCUMENT: CreatorInventoryAssetType.TextDocument,
  VIDEO: CreatorInventoryAssetType.Video,
  VOICE: CreatorInventoryAssetType.Voice,
};

const sourceDetailsToSourceType: Record<string, DevelopmentItemsInventorySource> = {
  createdDetails: CreatorInventorySourceType.Created,
  purchasedDetails: CreatorInventorySourceType.Purchased,
  sharedDetails: CreatorInventorySourceType.Shared,
};

/**
 * Text documents and voices are behind feature flags, so callers pass the resolved gates.
 * An unresolved gate (`undefined`) is treated as disabled.
 */
export const getDevelopmentItemsAssetTypes = (
  isTextDocumentEnabled?: boolean,
  isVoiceAssetEnabled?: boolean,
): readonly CreatorInventoryAssetType[] => {
  if (isTextDocumentEnabled === true && isVoiceAssetEnabled === true) {
    return allDevelopmentItemsAssetTypes;
  }
  if (isTextDocumentEnabled !== true && isVoiceAssetEnabled !== true) {
    return ungatedDevelopmentItemsAssetTypes;
  }
  return [
    ...ungatedDevelopmentItemsAssetTypes,
    ...(isTextDocumentEnabled === true ? [CreatorInventoryAssetType.TextDocument] : []),
    ...(isVoiceAssetEnabled === true ? [CreatorInventoryAssetType.Voice] : []),
  ];
};

/**
 * The scoped-search options: the active type first, then every other type the creator can see.
 * Gated types are excluded so search never offers a scope the asset type dropdown does not have.
 */
export const getDevelopmentItemsSearchAssetTypes = (
  activeAssetType: CreatorInventoryAssetType,
  isTextDocumentEnabled?: boolean,
  isVoiceAssetEnabled?: boolean,
): CreatorInventoryAssetType[] => [
  activeAssetType,
  ...getDevelopmentItemsAssetTypes(isTextDocumentEnabled, isVoiceAssetEnabled).filter(
    (assetType) => assetType !== activeAssetType,
  ),
];

/**
 * Whether an asset type is served by the consolidated Creator Inventory flow.
 *
 * Gated asset type flags are required rather than optional, and accept `undefined` for a gate that
 * has not resolved yet. Omitting them read as "gate off", so a caller that forgot them silently
 * got `false` for gated types with no type error — which is how the filter-reset check in
 * `CreationsContainer` came to treat Model ↔ TextDocument as leaving the consolidated flow.
 */
export const isDevelopmentItemAsset = (
  assetType: Asset,
  isTextDocumentEnabled: boolean | undefined,
  isVoiceAssetEnabled?: boolean,
): boolean => {
  if (assetType === Asset.TextDocument) {
    return isTextDocumentEnabled === true;
  }
  if (assetType === Asset.Voice) {
    return isVoiceAssetEnabled === true;
  }
  return developmentItemAssets.has(assetType);
};

/**
 * Whether an item's asset type has a visual thumbnail worth requesting.
 *
 * Text documents and voices have no visual representation, and the thumbnails service is called
 * with a placeholder return policy — so asking for one yields a placeholder image rather than
 * nothing, which would render a meaningless icon. Mirrors the developer-item status card and
 * configure form, which omit the thumbnail for these asset types for the same reason.
 *
 * An unknown asset type keeps its thumbnail: absent evidence, the visual types are the common case.
 */
export const hasDevelopmentItemThumbnail = (
  assetType: CreatorInventoryAssetType | undefined,
): boolean =>
  assetType !== CreatorInventoryAssetType.TextDocument &&
  assetType !== CreatorInventoryAssetType.Voice;

export const isDevelopmentItemDirectlyArchivable = (
  assetType: CreatorInventoryAssetType | undefined,
): boolean => assetType != null && directlyArchivableDevelopmentItemsAssetTypes.has(assetType);

export const isDevelopmentItemArchivedViewAvailable = (
  assetType: CreatorInventoryAssetType | undefined,
): boolean => assetType != null && archivedViewDevelopmentItemsAssetTypes.has(assetType);

/**
 * The legacy archived view lists one asset type at a time. The search index filters any selection
 * by archive state, so Archived stays selected while the asset type selection changes.
 */
export const isDevelopmentItemsArchivedViewAvailable = (
  assetTypes: DevelopmentItemsAssetTypesSelection,
  isSearchIndexArchiveFilterEnabled: boolean,
): boolean =>
  isSearchIndexArchiveFilterEnabled ||
  isDevelopmentItemArchivedViewAvailable(assetTypes.length === 1 ? assetTypes[0] : undefined);

export const isDevelopmentItemsSort = (value: string | undefined): value is DevelopmentItemsSort =>
  developmentItemsSortOptions.some((option) => option === value);

/** The API only orders browse results; a text query is always ranked by relevance. */
export const getCreatorInventoryOrderBy = (
  sort: DevelopmentItemsSort,
  query: string,
): CreatorInventoryOrderBy | undefined =>
  query.trim().length > 0 ? undefined : sortToOrderBy[sort];

/**
 * Whether an item's asset type has a Creator Store page worth linking to.
 *
 * Text documents and voices are not listed on Creator Store, so "View Asset Details" would open a
 * page that does not exist. Mirrors the legacy `MARKETPLACE_LINK_EXCLUDED_ASSETS`, which drops the
 * developer item sidebar's "open in marketplace" link for the same reason.
 *
 * An unknown asset type keeps the link: absent evidence, the listed types are the common case.
 */
export const hasDevelopmentItemCreatorStorePage = (
  assetType: CreatorInventoryAssetType | undefined,
): boolean =>
  assetType !== CreatorInventoryAssetType.TextDocument &&
  assetType !== CreatorInventoryAssetType.Voice;

export const canConfigureDevelopmentItem = (
  item: Pick<DevelopmentItemsInventoryItem, 'sources'>,
): boolean => item.sources.includes(CreatorInventorySourceType.Created);

// A shared Voice may grant Use without Edit. Creators still open their own assets directly.
export const isDevelopmentItemPageEditGated = (item: DevelopmentItemsInventoryItem): boolean =>
  item.assetType === CreatorInventoryAssetType.Voice &&
  item.sources.includes(CreatorInventorySourceType.Shared) &&
  !canConfigureDevelopmentItem(item);

export const isDevelopmentItemsAssetType = (
  value: string | undefined,
  isTextDocumentEnabled?: boolean,
  isVoiceAssetEnabled?: boolean,
): value is CreatorInventoryAssetType => {
  if (value == null || !developmentItemsAssetTypeSet.has(value)) {
    return false;
  }
  if (textDocumentAssetTypeSet.has(value)) {
    return isTextDocumentEnabled === true;
  }
  if (voiceAssetTypeSet.has(value)) {
    return isVoiceAssetEnabled === true;
  }
  return true;
};

export const isDevelopmentItemsAllAssetTypes = (
  value: string | undefined,
): value is DevelopmentItemsAssetTypeFilter.All => value === DevelopmentItemsAssetTypeFilter.All;

export const isDevelopmentItemsAssetTypeSelection = (
  value: string | undefined,
  isTextDocumentEnabled?: boolean,
  isVoiceAssetEnabled?: boolean,
): value is DevelopmentItemsAssetTypeSelection =>
  isDevelopmentItemsAllAssetTypes(value) ||
  isDevelopmentItemsAssetType(value, isTextDocumentEnabled, isVoiceAssetEnabled);

export const isDevelopmentItemsSourceSelection = (
  value: string | undefined,
): value is DevelopmentItemsSourceSelection =>
  value != null && developmentItemsSourceSet.has(value);

export const isDevelopmentItemsView = (value: string | undefined): value is DevelopmentItemsView =>
  value === 'grid' || value === 'list';

export const getLegacyDevelopmentItemsAssetType = (assetType: CreatorInventoryAssetType): Asset =>
  developmentItemsAssetTypeToAsset[assetType];

/** Multi asset search opens on every source; the legacy experience opens on the creator's uploads. */
export const getDefaultDevelopmentItemsSource = (
  isMultiAssetSearchEnabled: boolean,
): DevelopmentItemsSourceSelection =>
  isMultiAssetSearchEnabled ? DevelopmentItemsSourceFilter.All : CreatorInventorySourceType.Created;

export const hasActiveDevelopmentItemsInventoryFilters = ({
  defaultSource,
  query,
  showArchived,
  source,
}: {
  defaultSource: DevelopmentItemsSourceSelection;
  query: string;
  showArchived: boolean;
  source: DevelopmentItemsSourceSelection;
}): boolean => query.trim().length > 0 || showArchived || source !== defaultSource;

export const filterDevelopmentItemsByArchivedState = (
  items: DevelopmentItemsInventoryItem[],
  showArchived: boolean,
): DevelopmentItemsInventoryItem[] =>
  items.filter((item) => (showArchived ? item.state === 'Archived' : item.state !== 'Archived'));

export const mergeOptimisticArchivedDevelopmentItems = (
  items: DevelopmentItemsInventoryItem[],
  optimisticItems: ReadonlyMap<number, DevelopmentItemsInventoryItem>,
  assetTypes: DevelopmentItemsAssetTypesSelection,
): DevelopmentItemsInventoryItem[] => {
  const existingAssetIds = new Set(items.map((item) => item.assetId));
  return [
    ...items,
    ...[...optimisticItems.values()].filter(
      (item) =>
        item.assetType != null &&
        (assetTypes.length === 0 || assetTypes.includes(item.assetType)) &&
        !existingAssetIds.has(item.assetId),
    ),
  ];
};

export const buildCreatorInventoryScope = (
  userId: number | undefined,
  groupId: number | undefined,
): CreatorInventoryScope | undefined => {
  if (groupId != null) {
    return { type: CreatorInventoryScopeType.Group, id: groupId };
  }
  if (userId != null) {
    return { type: CreatorInventoryScopeType.User, id: userId };
  }
  return undefined;
};

export const buildCreatorInventorySearchFilter = (
  scope: CreatorInventoryScope,
  assetTypes: DevelopmentItemsAssetTypesSelection,
  source: DevelopmentItemsSourceSelection,
  isArchived?: boolean,
): SearchCreatorInventoryItemsFilter => ({
  assetTypes:
    assetTypes.length === 0
      ? [CreatorInventoryApiAssetTypeOrCategory.Development]
      : assetTypes.map((assetType) => assetTypeToApiAssetType[assetType]),
  ...(scope.type === CreatorInventoryScopeType.Group
    ? { groupIds: [scope.id] }
    : { userIds: [scope.id] }),
  ...(source === DevelopmentItemsSourceFilter.All ? {} : { sources: [source] }),
  ...(isArchived == null ? {} : { isArchived }),
});

export const buildIpFamilyInventorySearchFilter = (
  ipFamilyId: string,
  assetTypes: DevelopmentItemsAssetTypesSelection,
): SearchCreatorInventoryItemsFilter => ({
  ...(assetTypes.length === 0
    ? {}
    : { assetTypes: assetTypes.map((assetType) => assetTypeToApiAssetType[assetType]) }),
  ipFamilyIds: [ipFamilyId],
});

const parseDate = (value: string | Date | undefined): Date | undefined => {
  if (value == null) {
    return undefined;
  }
  const parsedDate = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsedDate.getTime()) ? undefined : parsedDate;
};

const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/;

const parseVersionNumber = (revisionId: string | undefined): number | undefined =>
  revisionId != null && POSITIVE_INTEGER_PATTERN.test(revisionId) ? Number(revisionId) : undefined;

const getSources = (sources: CreatorInventorySource[] | undefined) => {
  const result = new Set<DevelopmentItemsInventorySource>();
  sources?.forEach((source) => {
    Object.entries(source).forEach(([detailKey, details]) => {
      if (details == null) {
        return;
      }
      const sourceType = sourceDetailsToSourceType[detailKey];
      if (sourceType != null) {
        result.add(sourceType);
      }
    });
  });
  return [...result];
};

const normalizeAssetType = (
  value: string | number | undefined,
): CreatorInventoryAssetType | undefined => {
  if (value == null) {
    return undefined;
  }
  return normalizedAssetTypes[value.toString().toUpperCase()];
};

export const mapCreatorInventoryItem = (
  item: CreatorInventoryItem,
): DevelopmentItemsInventoryItem | undefined => {
  const asset = item.assetItem?.asset;
  if (asset == null) {
    return undefined;
  }

  const assetId =
    typeof asset.assetId === 'number' ? asset.assetId : Number.parseInt(asset.assetId ?? '', 10);
  if (Number.isNaN(assetId)) {
    return undefined;
  }
  const displayName = asset.displayName?.trim();
  const creatorName = asset.creationContext?.creator?.name?.trim();
  const moderationState = asset.moderationResult?.moderationState;

  return {
    id: item.path ?? assetId.toString(),
    assetId,
    assetType: normalizeAssetType(asset.assetType),
    created: parseDate(asset.createTime),
    creatorName: creatorName == null || creatorName.length === 0 ? undefined : creatorName,
    isPackage: item.assetItem?.isPackage === true,
    moderationState:
      moderationState === CreatorInventoryApiModerationState.Approved ||
      moderationState === CreatorInventoryApiModerationState.Rejected ||
      moderationState === CreatorInventoryApiModerationState.Reviewing
        ? moderationState
        : undefined,
    name: displayName == null || displayName.length === 0 ? assetId.toString() : displayName,
    sources: getSources(item.assetItem?.sources),
    state:
      asset.state === CreatorInventoryApiState.Active ||
      asset.state === CreatorInventoryApiState.Archived
        ? asset.state
        : undefined,
    updated: parseDate(asset.updateTime),
    // creator-inventory fills revisionId with the latest version number.
    revisionId: parseVersionNumber(asset.revisionId),
    versionStatus:
      asset.versionStatus === CreatorInventoryApiAssetVersionStatus.Draft ||
      asset.versionStatus === CreatorInventoryApiAssetVersionStatus.Published
        ? asset.versionStatus
        : undefined,
  };
};
