import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import type { ImportAnalytics } from '../../manager/prototype/importStore';
import {
  DevelopmentItemsAssetTypeFilter,
  type DevelopmentItemsAssetTypeSelection,
  type DevelopmentItemsAssetTypesSelection,
  type DevelopmentItemsInventoryItem,
  type DevelopmentItemsSort,
  type DevelopmentItemsSourceSelection,
  type DevelopmentItemsView,
} from './developmentItemsInventoryUtils';

const CREATOR_INVENTORY_SURFACE = 'development_items';

type AnalyticsParameter = boolean | number | string | undefined;
type AnalyticsParameters = Record<string, AnalyticsParameter>;

export type DevelopmentItemsSearchExperience = 'legacy' | 'multi_asset';

/** The browsing controls in effect, so legacy and multi asset search can be compared per event. */
export type DevelopmentItemsBrowseContext = {
  assetTypes: DevelopmentItemsAssetTypesSelection;
  experience: DevelopmentItemsSearchExperience;
  showArchived: boolean;
  sort?: DevelopmentItemsSort;
  source: DevelopmentItemsSourceSelection;
};

export type DevelopmentItemsFilterName = 'asset_type' | 'source' | 'status';

const formatAssetTypes = (assetTypes: DevelopmentItemsAssetTypesSelection) =>
  assetTypes.length === 0 ? DevelopmentItemsAssetTypeFilter.All : [...assetTypes].sort().join(',');

const getBrowseParameters = ({
  assetTypes,
  experience,
  showArchived,
  sort,
  source,
}: DevelopmentItemsBrowseContext): AnalyticsParameters => ({
  asset_type_count: assetTypes.length,
  asset_types: formatAssetTypes(assetTypes),
  search_experience: experience,
  show_archived: showArchived,
  sort,
  source_filter: source,
});

export type DevelopmentItemsCreatorType = 'group' | 'user';
export type DevelopmentItemsMenuSource = 'context_menu' | 'overflow';
export type DevelopmentItemsMenuAction =
  | 'archive_asset'
  | 'configure_asset'
  | 'copy_asset_id'
  | 'copy_mesh_id'
  | 'copy_texture_id'
  | 'open_asset_details'
  | 'restore_asset';

const stringifyParameters = (parameters: AnalyticsParameters): Record<string, string> =>
  Object.entries(parameters).reduce<Record<string, string>>((result, [key, value]) => {
    if (value !== undefined) {
      result[key] = String(value);
    }
    return result;
  }, {});

const logClickEvent = (
  eventName: CreatorDashboardEventType,
  parameters: AnalyticsParameters,
  surface: string = CREATOR_INVENTORY_SURFACE,
) => {
  unifiedLoggerClient.logClickEvent({
    eventName,
    parameters: stringifyParameters({
      ...parameters,
      surface,
    }),
  });
};

const logImpressionEvent = (
  eventName: CreatorDashboardEventType,
  parameters: AnalyticsParameters,
  surface: string = CREATOR_INVENTORY_SURFACE,
) => {
  unifiedLoggerClient.logImpressionEvent({
    eventName,
    parameters: stringifyParameters({
      ...parameters,
      surface,
    }),
  });
};

const logErrorEvent = (eventName: CreatorDashboardEventType, parameters: AnalyticsParameters) => {
  unifiedLoggerClient.logErrorEvent({
    eventName,
    parameters: stringifyParameters({
      ...parameters,
      surface: CREATOR_INVENTORY_SURFACE,
    }),
  });
};

export const developmentItemsBulkUploadAnalytics: ImportAnalytics = {
  logAction: (action, parameters = {}) => {
    logClickEvent(CreatorDashboardEventType.CreatorInventoryBulkUploadAction, {
      ...parameters,
      action,
    });
  },
  logBatchResult: (result, parameters) => {
    logImpressionEvent(CreatorDashboardEventType.CreatorInventoryBulkUploadBatch, {
      ...parameters,
      result,
    });
  },
  logError: (error, parameters = {}) => {
    logErrorEvent(CreatorDashboardEventType.CreatorInventoryBulkUploadError, {
      ...parameters,
      error_type: error,
    });
  },
};

const getItemParameters = (item: DevelopmentItemsInventoryItem): AnalyticsParameters => ({
  asset_id: item.assetId,
  asset_type: item.assetType ?? 'unknown',
  item_state: item.state ?? 'unknown',
  item_sources: item.sources.join(','),
});

export const logDevelopmentItemsPageView = ({
  assetType,
  creatorType,
  queryLength,
  view,
  ...context
}: DevelopmentItemsBrowseContext & {
  assetType: DevelopmentItemsAssetTypeSelection;
  creatorType: DevelopmentItemsCreatorType;
  queryLength: number;
  view: DevelopmentItemsView;
}) => {
  logImpressionEvent(CreatorDashboardEventType.CreatorInventoryPageView, {
    ...getBrowseParameters(context),
    asset_type: assetType,
    creator_type: creatorType,
    query_length: queryLength,
    view_mode: view,
  });
};

type DevelopmentItemDisplayEventParameters = {
  item: DevelopmentItemsInventoryItem;
  pageNumber: number;
  pageSize: number;
  position: number;
  surface?: string;
  view: DevelopmentItemsView;
};

export const logDevelopmentItemImpression = ({
  item,
  pageNumber,
  pageSize,
  position,
  surface,
  view,
}: DevelopmentItemDisplayEventParameters) => {
  logImpressionEvent(
    CreatorDashboardEventType.CreatorInventoryItemImpression,
    {
      ...getItemParameters(item),
      page_number: pageNumber,
      page_size: pageSize,
      position,
      view_mode: view,
    },
    surface,
  );
};

export const logDevelopmentItemClick = ({
  item,
  pageNumber,
  pageSize,
  position,
  surface,
  view,
}: DevelopmentItemDisplayEventParameters) => {
  logClickEvent(
    CreatorDashboardEventType.CreatorInventoryItemClick,
    {
      ...getItemParameters(item),
      page_number: pageNumber,
      page_size: pageSize,
      position,
      view_mode: view,
    },
    surface,
  );
};

/** The browse context is the one the search runs with, so a scope select carries its new type. */
export const logDevelopmentItemsSearch = ({
  action,
  assetType,
  queryLength,
  selectedAssetType,
  ...context
}: DevelopmentItemsBrowseContext & {
  action: 'clear' | 'scope_select' | 'submit';
  assetType: DevelopmentItemsAssetTypeSelection;
  queryLength: number;
  selectedAssetType?: DevelopmentItemsAssetTypeSelection;
}) => {
  logClickEvent(CreatorDashboardEventType.CreatorInventorySearch, {
    ...getBrowseParameters(context),
    action,
    asset_type: assetType,
    query_length: queryLength,
    selected_asset_type: selectedAssetType,
  });
};

/** The first page shown for a query and filter combination, for zero result rates. */
export const logDevelopmentItemsResults = ({
  hasMoreResults,
  queryLength,
  resultCount,
  ...context
}: DevelopmentItemsBrowseContext & {
  hasMoreResults: boolean;
  queryLength: number;
  resultCount: number;
}) => {
  logImpressionEvent(CreatorDashboardEventType.CreatorInventoryResults, {
    ...getBrowseParameters(context),
    has_more_results: hasMoreResults,
    query_length: queryLength,
    result_count: resultCount,
  });
};

/** The browse context is the one after the action, so an apply reports the filters it applied. */
export const logDevelopmentItemsFilter = ({
  action,
  changedFilters,
  ...context
}: DevelopmentItemsBrowseContext & {
  action: 'apply' | 'clear_archived' | 'clear_source' | 'open' | 'quick_filter' | 'reset';
  changedFilters?: readonly DevelopmentItemsFilterName[];
}) => {
  logClickEvent(CreatorDashboardEventType.CreatorInventoryFilter, {
    ...getBrowseParameters(context),
    action,
    changed_filters: changedFilters == null ? undefined : [...changedFilters].sort().join(','),
  });
};

export const logDevelopmentItemsAssetTypeChange = (parameters: {
  experience: DevelopmentItemsSearchExperience;
  from: DevelopmentItemsAssetTypesSelection;
  to: DevelopmentItemsAssetTypesSelection;
}) => {
  const toAssetType = parameters.to.length === 1 ? parameters.to[0] : undefined;
  const fromAssetType = parameters.from.length === 1 ? parameters.from[0] : undefined;
  logClickEvent(CreatorDashboardEventType.CreatorInventoryAssetTypeChange, {
    from_asset_type: fromAssetType ?? DevelopmentItemsAssetTypeFilter.All,
    from_asset_types: formatAssetTypes(parameters.from),
    search_experience: parameters.experience,
    to_asset_type: toAssetType ?? DevelopmentItemsAssetTypeFilter.All,
    to_asset_type_count: parameters.to.length,
    to_asset_types: formatAssetTypes(parameters.to),
  });
};

export const logDevelopmentItemsViewChange = (parameters: {
  from: DevelopmentItemsView;
  to: DevelopmentItemsView;
}) => {
  logClickEvent(CreatorDashboardEventType.CreatorInventoryViewChange, {
    from_view_mode: parameters.from,
    to_view_mode: parameters.to,
  });
};

/** An open logs the current sort; a change logs the browse context it was changed from. */
export const logDevelopmentItemsSort = ({
  action,
  control,
  to,
  ...context
}: DevelopmentItemsBrowseContext & {
  action: 'change' | 'open';
  control: 'column_header' | 'menu';
  to?: DevelopmentItemsSort;
}) => {
  logClickEvent(CreatorDashboardEventType.CreatorInventorySort, {
    ...getBrowseParameters(context),
    action,
    from_sort: context.sort,
    sort_control: control,
    to_sort: to,
  });
};

export const logDevelopmentItemsPagination = (parameters: {
  action: 'page_change' | 'page_size_change';
  from: number;
  to: number;
}) => {
  logClickEvent(CreatorDashboardEventType.CreatorInventoryPagination, {
    action: parameters.action,
    from: parameters.from,
    to: parameters.to,
  });
};

export const logDevelopmentItemsMenuOpen = (
  item: DevelopmentItemsInventoryItem,
  source: DevelopmentItemsMenuSource,
  surface?: string,
) => {
  logClickEvent(
    CreatorDashboardEventType.CreatorInventoryMenuOpen,
    {
      ...getItemParameters(item),
      menu_source: source,
    },
    surface,
  );
};

export const logDevelopmentItemsMenuAction = (
  item: DevelopmentItemsInventoryItem,
  action: DevelopmentItemsMenuAction,
  source: DevelopmentItemsMenuSource | 'table_cell',
  surface?: string,
) => {
  logClickEvent(
    CreatorDashboardEventType.CreatorInventoryMenuAction,
    {
      ...getItemParameters(item),
      action,
      menu_source: source,
    },
    surface,
  );
};

export const logDevelopmentItemsRetry = ({
  assetType,
  ...context
}: DevelopmentItemsBrowseContext & {
  assetType: DevelopmentItemsAssetTypeSelection;
}) => {
  logClickEvent(CreatorDashboardEventType.CreatorInventoryRetry, {
    ...getBrowseParameters(context),
    asset_type: assetType,
  });
};
