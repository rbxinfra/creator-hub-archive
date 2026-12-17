import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import { Alert, clsx, ProgressCircle, SegmentedControl } from '@rbx/foundation-ui';
import type { TSegmentedControlIconItem } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import {
  CreatorInventoryAssetType,
  CreatorInventorySourceType,
} from '@modules/clients/creatorInventory';
import { getResponseFromError } from '@modules/clients/utils';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { FrontendFlagName } from '@modules/toolboxService/toolboxFeatureManagement';
import { useToolboxServiceApiProvider } from '@modules/toolboxService/ToolboxServiceApiProvider';
import useCreationsFilters from '../../common/hooks/useCreationsFilters';
import useEnableMultiAssetSearch from '../../common/hooks/useEnableMultiAssetSearch';
import { cacheDevelopmentItemArchiveState } from '../../common/utils/developmentItemsInventoryCache';
import { addPublishingConsolidationReturnTo } from '../../common/utils/publishingConsolidationNavigation';
import useTextDocumentGate from '../../home/hooks/useTextDocumentGate';
import useVoiceAssetGate from '../../home/hooks/useVoiceAssetGate';
import { DevelopmentItemsBulkUpload } from './bulkUpload/DevelopmentItemsBulkUpload';
import DevelopmentItemsActiveFiltersRow from './components/DevelopmentItemsActiveFiltersRow';
import DevelopmentItemsEmptyState from './components/DevelopmentItemsEmptyState';
import DevelopmentItemsFilterSheet from './components/DevelopmentItemsFilterSheet';
import DevelopmentItemsGrid from './components/DevelopmentItemsGrid';
import DevelopmentItemsInventoryHeader from './components/DevelopmentItemsInventoryHeader';
import DevelopmentItemsLegacyEntryPoints from './components/DevelopmentItemsLegacyEntryPoints';
import DevelopmentItemsList from './components/DevelopmentItemsList';
import type { DevelopmentItemsListLabels } from './components/DevelopmentItemsList';
import DevelopmentItemsPagination from './components/DevelopmentItemsPagination';
import type { DevelopmentItemsPaginationProps } from './components/DevelopmentItemsPagination';
import DevelopmentItemsScopedSearch from './components/DevelopmentItemsScopedSearch';
import type {
  DevelopmentItemsSearchScope,
  DevelopmentItemsSearchScopeSuggestions,
} from './components/DevelopmentItemsScopedSearch';
import DevelopmentItemsSortControl from './components/DevelopmentItemsSortControl';
import DevelopmentItemsToolbar from './components/DevelopmentItemsToolbar';
import type { DevelopmentItemVersionLabels } from './components/DevelopmentItemVersionLabel';
import InventoryFilterDropdown from './components/InventoryFilterDropdown';
import {
  logDevelopmentItemsAssetTypeChange,
  logDevelopmentItemsPageView,
  logDevelopmentItemsPagination,
  logDevelopmentItemsResults,
  logDevelopmentItemsRetry,
  logDevelopmentItemsSearch,
  logDevelopmentItemsViewChange,
  type DevelopmentItemsBrowseContext,
} from './developmentItemsAnalytics';
import {
  buildCreatorInventoryScope,
  canConfigureDevelopmentItem,
  DEFAULT_DEVELOPMENT_ITEMS_SORT,
  DevelopmentItemsAssetTypeFilter,
  developmentItemsAssetTypeLabelKeys,
  developmentItemsItemAssetTypeLabelKeys,
  type DevelopmentItemsSort,
  DevelopmentItemsSourceFilter,
  DevelopmentItemsStatusFilter,
  filterDevelopmentItemsByArchivedState,
  getCreatorInventoryOrderBy,
  getDefaultDevelopmentItemsSource,
  getDevelopmentItemsAssetTypes,
  getDevelopmentItemsSearchAssetTypes,
  hasActiveDevelopmentItemsInventoryFilters,
  hasDevelopmentItemCreatorStorePage,
  hasDevelopmentItemThumbnail,
  isDevelopmentItemArchivedViewAvailable,
  isDevelopmentItemDirectlyArchivable,
  isDevelopmentItemPageEditGated,
  isDevelopmentItemsAllAssetTypes,
  isDevelopmentItemsAssetType,
  isDevelopmentItemsSort,
  isDevelopmentItemsSourceSelection,
  isDevelopmentItemsView,
  mergeOptimisticArchivedDevelopmentItems,
  type DevelopmentItemsAssetTypesSelection,
  type DevelopmentItemsAssetTypeSelection,
  type DevelopmentItemsInventoryItem,
  type DevelopmentItemsSourceSelection,
  type DevelopmentItemsView,
} from './developmentItemsInventoryUtils';
import useDevelopmentItemArchivableAssetIds from './useDevelopmentItemArchivableAssetIds';
import useDevelopmentItemEditPermissions from './useDevelopmentItemEditPermissions';
import useDevelopmentItemsFilters from './useDevelopmentItemsFilters';
import useDevelopmentItemsInventory, {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
} from './useDevelopmentItemsInventory';
import useDevelopmentItemsInventoryTranslations from './useDevelopmentItemsInventoryTranslations';
import useDevelopmentItemsSort from './useDevelopmentItemsSort';
import useDevelopmentItemThumbnailUrls from './useDevelopmentItemThumbnailUrls';
import useDevelopmentItemToolboxIds, { EMPTY_TOOLBOX_IDS } from './useDevelopmentItemToolboxIds';
import useLegacyArchivedDevelopmentItemsInventory, {
  LEGACY_ARCHIVED_DEFAULT_PAGE_SIZE,
  LEGACY_ARCHIVED_PAGE_SIZE_OPTIONS,
} from './useLegacyArchivedDevelopmentItemsInventory';

const INVENTORY_QUERY_KEYS = [
  'activeTab',
  'inventoryAssetType',
  'inventoryAssetTypes',
  'inventoryPage',
  'inventoryPageSize',
  'inventoryPageToken',
  'inventoryQuery',
  'inventorySort',
  'inventorySource',
  'inventoryStatus',
  'inventoryView',
] as const;

const DEFAULT_INVENTORY_VIEW: DevelopmentItemsView = 'list';
const INVENTORY_VIEW_STORAGE_KEY = 'developmentItemsInventoryView';

const LEGACY_ASSET_TYPE_DROPDOWN_CLASS = '[width:192px]';
const EMPTY_ARCHIVABLE_ASSET_IDS: ReadonlySet<number> = new Set();
const EMPTY_ASSET_TYPES: DevelopmentItemsAssetTypesSelection = [];
const PAGE_SIZE_OPTION_SET = new Set<number>(PAGE_SIZE_OPTIONS);
const LEGACY_ARCHIVED_PAGE_SIZE_OPTION_SET = new Set<number>(LEGACY_ARCHIVED_PAGE_SIZE_OPTIONS);

export const isDevelopmentItemsInventoryAccessDenied = (error: unknown) =>
  getResponseFromError(error)?.status === StatusCodes.FORBIDDEN ||
  (typeof error === 'object' && error !== null && 'status' in error && error.status === 403);

const getInventoryErrorStatus = (error: unknown) =>
  getResponseFromError(error)?.status ??
  (typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined);

const getQueryValue = (value: string | string[] | undefined | null) => {
  const result = Array.isArray(value) ? value[0] : value;
  return result ?? undefined;
};

const getPage = (value: string | undefined) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
};

const getPageSize = (value: string | undefined) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return PAGE_SIZE_OPTION_SET.has(parsed) ? parsed : DEFAULT_PAGE_SIZE;
};

export type DevelopmentItemsInventoryProps = {
  groupId?: number;
  useTabNavigationSpacing?: boolean;
  userId?: number;
};

const DevelopmentItemsInventory: FunctionComponent<DevelopmentItemsInventoryProps> = ({
  groupId,
  useTabNavigationSpacing = false,
  userId,
}) => {
  const router = useRouter();
  const { translate, translateWithNamespace } = useTranslation();
  const queryClient = useQueryClient();
  const isTextDocumentEnabled = useTextDocumentGate();
  const isVoiceAssetEnabled = useVoiceAssetGate();
  const { frontendFlags } = useToolboxServiceApiProvider();
  const isAssetVersionInUrlEnabled = frontendFlags[FrontendFlagName.FrontendFlagAssetVersionInUrl];
  // Waiting for IXP keeps the legacy inventory from loading only to be swapped for the new one.
  const { isEnabled: isMultiAssetSearchEnabled, isReady: isSearchExperienceReady } =
    useEnableMultiAssetSearch();
  const searchExperience = isMultiAssetSearchEnabled ? 'multi_asset' : 'legacy';
  const [queryParams, setQueryParams] = useQueryParams(INVENTORY_QUERY_KEYS);
  // The legacy experience keeps Archived in the Creations filters shared across tabs. The new
  // experience keeps it in the URL with the other inventory filters.
  const { isArchived: isLegacyArchived, setIsArchived: setLegacyIsArchived } =
    useCreationsFilters();
  const isArchived = isMultiAssetSearchEnabled
    ? getQueryValue(queryParams.inventoryStatus) === DevelopmentItemsStatusFilter.Archived
    : isLegacyArchived;
  const usesLegacyArchivedView = isArchived && !isMultiAssetSearchEnabled;
  // The search index filters any asset type selection by archive state, so its archived view
  // narrows the selection to the types that can be archived instead of requiring a single one.
  const narrowsArchivedAssetTypes = isArchived && isMultiAssetSearchEnabled;
  const translations = useDevelopmentItemsInventoryTranslations();
  const { searchSuggestion } = translations;
  const listLabels = useMemo<DevelopmentItemsListLabels>(
    () => ({
      actions: translations.actions,
      assetId: translations.assetId,
      assetIdCopied: translate('Message.CopySuccess', {
        item: translate('Label.AssetID'),
      }),
      assetIdWithValue: translations.assetIdWithValue,
      assetType: translations.assetType,
      creator: translations.creator,
      dateCreated: translations.dateCreated,
      lastUpdated: translations.lastUpdated,
      name: translations.name,
      package: translations.package,
      source: translations.inventorySource,
      version: translations.version,
    }),
    [
      translate,
      translations.actions,
      translations.assetId,
      translations.assetIdWithValue,
      translations.assetType,
      translations.creator,
      translations.dateCreated,
      translations.inventorySource,
      translations.lastUpdated,
      translations.name,
      translations.package,
      translations.version,
    ],
  );
  const versionLabels = useMemo<DevelopmentItemVersionLabels>(
    () => ({
      draft: translations.draft,
      learnMore: translations.learnMore,
      restrictedContent: translations.restrictedContent,
      restrictedContentDescription: translations.restrictedContentDescription,
      versionNumber: translations.versionNumber,
      violation: translations.violation,
    }),
    [
      translations.draft,
      translations.learnMore,
      translations.restrictedContent,
      translations.restrictedContentDescription,
      translations.versionNumber,
      translations.violation,
    ],
  );
  const sourceLabels = useMemo<Record<DevelopmentItemsSourceSelection, string>>(
    () => ({
      [DevelopmentItemsSourceFilter.All]: translations.allSources,
      [CreatorInventorySourceType.Created]: translations.uploadedByMe,
      [CreatorInventorySourceType.Purchased]: translations.acquiredFromStore,
      [CreatorInventorySourceType.Shared]: translations.sharedWithMe,
    }),
    [
      translations.acquiredFromStore,
      translations.allSources,
      translations.sharedWithMe,
      translations.uploadedByMe,
    ],
  );
  const viewItems = useMemo<TSegmentedControlIconItem[]>(
    () => [
      {
        value: 'grid',
        icon: 'icon-regular-grid',
        'aria-label': translations.grid,
      },
      {
        value: 'list',
        icon: 'icon-regular-list-bulleted',
        'aria-label': translations.list,
      },
    ],
    [translations.grid, translations.list],
  );

  const activeTab = getQueryValue(queryParams.activeTab);
  const queryAssetTypes =
    getQueryValue(queryParams.inventoryAssetTypes) ??
    getQueryValue(queryParams.inventoryAssetType) ??
    activeTab;
  const assetTypes = useMemo<DevelopmentItemsAssetTypesSelection>(() => {
    if (!isMultiAssetSearchEnabled) {
      return [
        isDevelopmentItemsAssetType(activeTab, isTextDocumentEnabled, isVoiceAssetEnabled)
          ? activeTab
          : CreatorInventoryAssetType.Model,
      ];
    }
    if (queryAssetTypes == null || isDevelopmentItemsAllAssetTypes(queryAssetTypes)) {
      return EMPTY_ASSET_TYPES;
    }
    // Asset types are picked one at a time, so a link listing several keeps the first one.
    return queryAssetTypes
      .split(',')
      .filter((value) =>
        isDevelopmentItemsAssetType(value, isTextDocumentEnabled, isVoiceAssetEnabled),
      )
      .filter(
        (value) => !narrowsArchivedAssetTypes || isDevelopmentItemArchivedViewAvailable(value),
      )
      .slice(0, 1);
  }, [
    activeTab,
    isMultiAssetSearchEnabled,
    isTextDocumentEnabled,
    isVoiceAssetEnabled,
    narrowsArchivedAssetTypes,
    queryAssetTypes,
  ]);
  // An empty selection requests Development, including fonts and animated images but not avatar
  // items. Voice is filtered below. Archived and Text Documents-off views need explicit lists.
  const inventoryAssetTypes = useMemo(() => {
    if (assetTypes.length > 0) {
      return assetTypes;
    }
    if (narrowsArchivedAssetTypes) {
      return getDevelopmentItemsAssetTypes(isTextDocumentEnabled, isVoiceAssetEnabled).filter(
        isDevelopmentItemArchivedViewAvailable,
      );
    }
    return isTextDocumentEnabled === true
      ? assetTypes
      : getDevelopmentItemsAssetTypes(false, isVoiceAssetEnabled);
  }, [assetTypes, isTextDocumentEnabled, isVoiceAssetEnabled, narrowsArchivedAssetTypes]);
  const selectedAssetType = assetTypes.length === 1 ? assetTypes[0] : undefined;
  const assetType: DevelopmentItemsAssetTypeSelection =
    selectedAssetType ?? DevelopmentItemsAssetTypeFilter.All;
  const legacyAssetType = selectedAssetType ?? CreatorInventoryAssetType.Model;

  const defaultSource = getDefaultDevelopmentItemsSource(isMultiAssetSearchEnabled);
  const querySource = getQueryValue(queryParams.inventorySource);
  const source: DevelopmentItemsSourceSelection = isDevelopmentItemsSourceSelection(querySource)
    ? querySource
    : defaultSource;

  const queryView = getQueryValue(queryParams.inventoryView);
  const [storedView, setStoredView] = useLocalStorage<DevelopmentItemsView>(
    INVENTORY_VIEW_STORAGE_KEY,
    DEFAULT_INVENTORY_VIEW,
  );
  const view: DevelopmentItemsView = isDevelopmentItemsView(queryView)
    ? queryView
    : isDevelopmentItemsView(storedView)
      ? storedView
      : DEFAULT_INVENTORY_VIEW;
  const query = getQueryValue(queryParams.inventoryQuery) ?? '';
  const isSearching = query.trim().length > 0;
  const querySort = getQueryValue(queryParams.inventorySort);
  const sort =
    isMultiAssetSearchEnabled && isDevelopmentItemsSort(querySort)
      ? querySort
      : DEFAULT_DEVELOPMENT_ITEMS_SORT;
  const orderBy = isMultiAssetSearchEnabled ? getCreatorInventoryOrderBy(sort, query) : undefined;
  const page = getPage(getQueryValue(queryParams.inventoryPage));
  const pageSize = getPageSize(getQueryValue(queryParams.inventoryPageSize));
  const effectivePageSize =
    usesLegacyArchivedView && !LEGACY_ARCHIVED_PAGE_SIZE_OPTION_SET.has(pageSize)
      ? LEGACY_ARCHIVED_DEFAULT_PAGE_SIZE
      : pageSize;
  const pageToken = getQueryValue(queryParams.inventoryPageToken);
  const scope = useMemo(() => buildCreatorInventoryScope(userId, groupId), [groupId, userId]);
  const [searchInput, setSearchInput] = useState(query);
  const [pageTokens, setPageTokens] = useState<ReadonlyMap<number, string | undefined>>(
    () =>
      new Map<number, string | undefined>([
        [0, undefined],
        [page, pageToken],
      ]),
  );
  const currentPage = pageTokens.has(page) ? page : 0;
  const currentPageToken = pageTokens.has(page) ? pageToken : undefined;
  const [archiveStateOverrides, setArchiveStateOverrides] = useState<
    ReadonlyMap<number, NonNullable<DevelopmentItemsInventoryItem['state']>>
  >(() => new Map());
  const [optimisticArchivedItems, setOptimisticArchivedItems] = useState<
    ReadonlyMap<number, DevelopmentItemsInventoryItem>
  >(() => new Map());
  const hasLoggedPageView = useRef(false);

  const resetPagination = useCallback(() => {
    setPageTokens(new Map([[0, undefined]]));
  }, []);

  const updateQuery = useCallback(
    (
      values: Partial<Record<(typeof INVENTORY_QUERY_KEYS)[number], string | number | null>>,
      resetPage = true,
    ) => {
      if (resetPage) {
        resetPagination();
      }
      setQueryParams(
        {
          ...values,
          ...(resetPage ? { inventoryPage: null, inventoryPageToken: null } : {}),
        },
        { skipHistory: true },
      );
    },
    [resetPagination, setQueryParams],
  );

  const browseContext = useMemo<DevelopmentItemsBrowseContext>(
    () => ({
      assetTypes,
      experience: searchExperience,
      showArchived: isArchived,
      sort: isMultiAssetSearchEnabled ? sort : undefined,
      source,
    }),
    [assetTypes, isArchived, isMultiAssetSearchEnabled, searchExperience, sort, source],
  );

  const applySearch = useCallback(
    (value: string) => {
      if (usesLegacyArchivedView && value.trim().length > 0) {
        setLegacyIsArchived(false);
      }
      updateQuery({ inventoryQuery: value.trim() || null });
    },
    [setLegacyIsArchived, updateQuery, usesLegacyArchivedView],
  );
  const commitSearch = useCallback(
    (value: string) => {
      const trimmedValue = value.trim();
      logDevelopmentItemsSearch({
        ...browseContext,
        action: 'submit',
        assetType,
        queryLength: trimmedValue.length,
      });
      applySearch(trimmedValue);
    },
    [applySearch, assetType, browseContext],
  );

  // Don't send a saved Voice cursor with the legacy Model fallback while the gate loads.
  const isInventoryReady =
    isSearchExperienceReady &&
    (isMultiAssetSearchEnabled ||
      activeTab !== CreatorInventoryAssetType.Voice ||
      isVoiceAssetEnabled != null);
  const activeInventoryQuery = useDevelopmentItemsInventory({
    assetTypes: inventoryAssetTypes,
    // Waiting for gated asset-type flags keeps an All request from loading twice.
    enabled:
      isInventoryReady &&
      (assetTypes.length > 0 || (isTextDocumentEnabled != null && isVoiceAssetEnabled != null)),
    isArchived: isMultiAssetSearchEnabled ? isArchived : undefined,
    orderBy,
    pageSize,
    pageToken: currentPageToken,
    query,
    scope: usesLegacyArchivedView ? undefined : scope,
    // Only uploaded items can be archived, matching the legacy archived view.
    source: isArchived ? CreatorInventorySourceType.Created : source,
  });
  const archivedInventoryQuery = useLegacyArchivedDevelopmentItemsInventory({
    assetType: legacyAssetType,
    enabled: isInventoryReady && usesLegacyArchivedView && scope != null,
    groupId,
    pageSize: effectivePageSize,
    pageToken: currentPageToken,
  });
  const inventoryQuery = usesLegacyArchivedView ? archivedInventoryQuery : activeInventoryQuery;
  const pageTokenErrorStatus =
    !usesLegacyArchivedView && currentPageToken != null && activeInventoryQuery.isError
      ? getInventoryErrorStatus(activeInventoryQuery.error)
      : undefined;
  const isPageTokenRejected = pageTokenErrorStatus === StatusCodes.BAD_REQUEST;
  useEffect(() => {
    if (isPageTokenRejected) {
      // oxlint-disable-next-line react/set-state-in-effect -- the server's rejection of the page token is the only signal to restart pagination
      updateQuery({});
    }
  }, [isPageTokenRejected, updateQuery]);
  useEffect(() => {
    if (hasLoggedPageView.current || scope == null || !isSearchExperienceReady) {
      return;
    }
    hasLoggedPageView.current = true;
    logDevelopmentItemsPageView({
      ...browseContext,
      assetType,
      creatorType: groupId == null ? 'user' : 'group',
      queryLength: query.length,
      view,
    });
  }, [assetType, browseContext, groupId, isSearchExperienceReady, query.length, scope, view]);
  const { refetch: refetchInventory } = inventoryQuery;
  const handleBulkUploadComplete = useCallback(() => {
    void refetchInventory();
  }, [refetchInventory]);
  const handleRetry = useCallback(() => {
    logDevelopmentItemsRetry({ ...browseContext, assetType });
    // A rejected nested search cursor also surfaces as a generic 500. Only restart on
    // explicit Retry, so a transient server failure doesn't silently reset the user's page.
    if (pageTokenErrorStatus === StatusCodes.INTERNAL_SERVER_ERROR) {
      updateQuery({});
      return;
    }
    void refetchInventory();
  }, [assetType, browseContext, pageTokenErrorStatus, refetchInventory, updateQuery]);
  const handleArchiveStateChange = useCallback(
    (
      item: DevelopmentItemsInventoryItem,
      state: NonNullable<DevelopmentItemsInventoryItem['state']>,
    ) => {
      if (isMultiAssetSearchEnabled) {
        cacheDevelopmentItemArchiveState(queryClient, { assetId: item.assetId, state });
        return;
      }
      setArchiveStateOverrides((currentOverrides) => {
        const nextOverrides = new Map(currentOverrides);
        nextOverrides.set(item.assetId, state);
        return nextOverrides;
      });
      setOptimisticArchivedItems((currentItems) => {
        const nextItems = new Map(currentItems);
        if (state === 'Archived') {
          nextItems.set(item.assetId, { ...item, state });
        } else {
          nextItems.delete(item.assetId);
        }
        return nextItems;
      });
      void refetchInventory();
    },
    [isMultiAssetSearchEnabled, queryClient, refetchInventory],
  );
  const availablePageTokens = useMemo(() => {
    const nextTokens = new Map(pageTokens);
    const nextPageToken = inventoryQuery.data?.nextPageToken;
    if (nextPageToken != null) {
      nextTokens.set(currentPage + 1, nextPageToken);
    }
    return nextTokens;
  }, [currentPage, inventoryQuery.data?.nextPageToken, pageTokens]);

  useEffect(() => {
    const queriedItems = inventoryQuery.data?.items;
    if (queriedItems == null) {
      return;
    }

    // oxlint-disable-next-line react/set-state-in-effect -- server responses intentionally reconcile the local optimistic archive state
    setArchiveStateOverrides((currentOverrides) => {
      let nextOverrides: Map<number, NonNullable<DevelopmentItemsInventoryItem['state']>> | null =
        null;
      queriedItems.forEach((item) => {
        if (currentOverrides.get(item.assetId) === item.state) {
          nextOverrides ??= new Map(currentOverrides);
          nextOverrides.delete(item.assetId);
        }
      });
      return nextOverrides ?? currentOverrides;
    });

    if (isArchived) {
      const indexedAssetIds = new Set(queriedItems.map((item) => item.assetId));
      setOptimisticArchivedItems((currentItems) => {
        const nextItems = new Map(currentItems);
        indexedAssetIds.forEach((assetId) => nextItems.delete(assetId));
        return nextItems.size === currentItems.size ? currentItems : nextItems;
      });
    }
  }, [inventoryQuery.data?.items, isArchived]);

  const items = useMemo(() => {
    const queriedItems = inventoryQuery.data?.items ?? [];
    const mergedItems = isArchived
      ? mergeOptimisticArchivedDevelopmentItems(queriedItems, optimisticArchivedItems, assetTypes)
      : queriedItems;
    const inventoryItems = mergedItems.map((item) => {
      const overriddenState = archiveStateOverrides.get(item.assetId);
      return overriddenState == null || overriddenState === item.state
        ? item
        : { ...item, state: overriddenState };
    });
    const visibleItems = filterDevelopmentItemsByArchivedState(inventoryItems, isArchived);
    return isVoiceAssetEnabled === true
      ? visibleItems
      : visibleItems.filter((item) => item.assetType !== CreatorInventoryAssetType.Voice);
  }, [
    archiveStateOverrides,
    assetTypes,
    inventoryQuery.data?.items,
    isArchived,
    isVoiceAssetEnabled,
    optimisticArchivedItems,
  ]);
  const loggedResultsKey = useRef<string | null>(null);
  const hasNextResultsPage = inventoryQuery.data?.nextPageToken != null;
  useEffect(() => {
    if (currentPage !== 0 || !inventoryQuery.isSuccess || inventoryQuery.isPlaceholderData) {
      return;
    }
    const resultsKey = JSON.stringify([browseContext, query]);
    if (loggedResultsKey.current === resultsKey) {
      return;
    }
    loggedResultsKey.current = resultsKey;
    logDevelopmentItemsResults({
      ...browseContext,
      hasMoreResults: hasNextResultsPage,
      queryLength: query.length,
      resultCount: items.length,
    });
  }, [
    browseContext,
    currentPage,
    hasNextResultsPage,
    inventoryQuery.isPlaceholderData,
    inventoryQuery.isSuccess,
    items.length,
    query,
  ]);
  const thumbnailAssetIds = useMemo(
    () =>
      items
        .filter((item) => hasDevelopmentItemThumbnail(item.assetType))
        .map((item) => item.assetId),
    [items],
  );
  const archiveCandidateAssetIds = useMemo(
    () =>
      items
        .filter(
          (item) =>
            canConfigureDevelopmentItem(item) &&
            isDevelopmentItemDirectlyArchivable(item.assetType),
        )
        .map((item) => item.assetId),
    [items],
  );
  const { data: searchIndexArchivableAssetIds } = useDevelopmentItemArchivableAssetIds(
    usesLegacyArchivedView ? [] : archiveCandidateAssetIds,
  );
  const archivableAssetIds = usesLegacyArchivedView
    ? (archivedInventoryQuery.data?.archivableAssetIds ?? EMPTY_ARCHIVABLE_ASSET_IDS)
    : (searchIndexArchivableAssetIds ?? EMPTY_ARCHIVABLE_ASSET_IDS);
  const { data: thumbnailUrls } = useDevelopmentItemThumbnailUrls(thumbnailAssetIds);
  const { data: toolboxIdsByAssetId = EMPTY_TOOLBOX_IDS } = useDevelopmentItemToolboxIds(items);

  const getSourceLabel = useCallback(
    (item: DevelopmentItemsInventoryItem) => {
      const labels = item.sources.map((itemSource) => sourceLabels[itemSource]);
      return labels.length > 0 ? labels.join(', ') : translate('Label.Unknown');
    },
    [sourceLabels, translate],
  );

  const getConfigureAssetUrl = useCallback(
    (item: DevelopmentItemsInventoryItem) => {
      const configureUrl = creatorHub.dashboard.getConfigureCreatorStoreItemUrl(item.assetId);
      return addPublishingConsolidationReturnTo(configureUrl, router.asPath);
    },
    [router.asPath],
  );
  const getAssetDetailsUrl = useCallback(
    (item: DevelopmentItemsInventoryItem) =>
      creatorHub.creatorStore.getAssetUrl(item.assetId, {
        version: isAssetVersionInUrlEnabled ? item.revisionId : undefined,
      }),
    [isAssetVersionInUrlEnabled],
  );
  const { data: editableAssetIds, isError: isEditPermissionsCheckFailed } =
    useDevelopmentItemEditPermissions(items, userId);
  const getItemUrl = useCallback(
    (item: DevelopmentItemsInventoryItem) => {
      if (isDevelopmentItemPageEditGated(item)) {
        // A failed refresh retains the last Edit decision. Only fall back to Configure's
        // own permission check when the request failed without a cached result.
        return (editableAssetIds?.has(item.assetId) ?? isEditPermissionsCheckFailed)
          ? getConfigureAssetUrl(item)
          : undefined;
      }
      if (
        canConfigureDevelopmentItem(item) ||
        !hasDevelopmentItemCreatorStorePage(item.assetType)
      ) {
        return getConfigureAssetUrl(item);
      }
      return getAssetDetailsUrl(item);
    },
    [editableAssetIds, getAssetDetailsUrl, getConfigureAssetUrl, isEditPermissionsCheckFailed],
  );
  const handleSelectItem = useCallback(
    (item: DevelopmentItemsInventoryItem) => {
      const itemUrl = getItemUrl(item);
      if (itemUrl != null) {
        void router.push(itemUrl);
      }
    },
    [getItemUrl, router],
  );

  const availableAssetTypes = useMemo(
    () => getDevelopmentItemsAssetTypes(isTextDocumentEnabled, isVoiceAssetEnabled),
    [isTextDocumentEnabled, isVoiceAssetEnabled],
  );
  const getAssetTypeLabel = useCallback(
    (value: CreatorInventoryAssetType | undefined) => {
      if (value == null) {
        return translate('Label.Unknown');
      }
      if (value === CreatorInventoryAssetType.Voice) {
        return translations.voices;
      }
      return translate(developmentItemsAssetTypeLabelKeys[value]);
    },
    [translate, translations.voices],
  );
  const getItemAssetTypeLabel = useCallback(
    (value: CreatorInventoryAssetType | undefined) => {
      if (value == null) {
        return translate('Label.Unknown');
      }
      if (value === CreatorInventoryAssetType.Voice) {
        return translations.voice;
      }
      return translate(developmentItemsItemAssetTypeLabelKeys[value]);
    },
    [translate, translations.voice],
  );
  const getMixedResultsAssetTypeLabel =
    selectedAssetType == null ? getItemAssetTypeLabel : undefined;
  const getListAssetTypeLabel = isMultiAssetSearchEnabled ? getItemAssetTypeLabel : undefined;
  const getCreatorName = useCallback(
    (item: DevelopmentItemsInventoryItem) => item.creatorName ?? translate('Label.Unknown'),
    [translate],
  );
  const getListCreatorName = isMultiAssetSearchEnabled ? getCreatorName : undefined;
  const itemVersionLabels = isMultiAssetSearchEnabled ? versionLabels : undefined;
  const assetTypeOptions = useMemo(
    () => [
      {
        label: translations.allAssetTypes,
        value: DevelopmentItemsAssetTypeFilter.All,
      },
      ...availableAssetTypes.map((option) => ({
        label: getAssetTypeLabel(option),
        value: option,
      })),
    ],
    [availableAssetTypes, getAssetTypeLabel, translations.allAssetTypes],
  );
  const quickFilterAssetTypeOptions = useMemo(
    () =>
      narrowsArchivedAssetTypes
        ? assetTypeOptions.filter(
            (option) =>
              option.value === DevelopmentItemsAssetTypeFilter.All ||
              isDevelopmentItemArchivedViewAvailable(option.value),
          )
        : assetTypeOptions,
    [assetTypeOptions, narrowsArchivedAssetTypes],
  );
  const legacyAssetTypeOptions = useMemo(
    () => assetTypeOptions.filter((option) => option.value !== DevelopmentItemsAssetTypeFilter.All),
    [assetTypeOptions],
  );
  const sourceOptions = useMemo(
    () =>
      [
        DevelopmentItemsSourceFilter.All,
        CreatorInventorySourceType.Created,
        CreatorInventorySourceType.Purchased,
        CreatorInventorySourceType.Shared,
      ].map((option) => ({ label: sourceLabels[option], value: option })),
    [sourceLabels],
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);
  }, []);
  const handleClearSearch = useCallback(() => {
    logDevelopmentItemsSearch({
      ...browseContext,
      action: 'clear',
      assetType,
      queryLength: searchInput.trim().length,
    });
    setSearchInput('');
    applySearch('');
  }, [applySearch, assetType, browseContext, searchInput]);
  const handleDismissSearch = useCallback(() => {
    setSearchInput(query);
  }, [query]);
  const handleSelectSearchScope = useCallback(
    (selectedScope: DevelopmentItemsSearchScope, value: string) => {
      if (
        !isDevelopmentItemsAssetType(
          selectedScope.value,
          isTextDocumentEnabled,
          isVoiceAssetEnabled,
        )
      ) {
        return;
      }
      logDevelopmentItemsSearch({
        ...browseContext,
        action: 'scope_select',
        assetType,
        assetTypes: [selectedScope.value],
        queryLength: value.trim().length,
        selectedAssetType: selectedScope.value,
        showArchived: false,
      });
      setSearchInput(value);
      if (isArchived) {
        setLegacyIsArchived(false);
      }
      updateQuery({ activeTab: selectedScope.value, inventoryQuery: value });
    },
    [
      assetType,
      browseContext,
      isArchived,
      isTextDocumentEnabled,
      isVoiceAssetEnabled,
      setLegacyIsArchived,
      updateQuery,
    ],
  );
  const scopeSuggestions = useMemo<DevelopmentItemsSearchScopeSuggestions | undefined>(
    () =>
      isMultiAssetSearchEnabled
        ? undefined
        : {
            getLabel: (value, selectedScope) => searchSuggestion(value, selectedScope.label),
            label: translations.searchWithinAssetType,
            onSelect: handleSelectSearchScope,
            scopes: getDevelopmentItemsSearchAssetTypes(
              legacyAssetType,
              isTextDocumentEnabled,
              isVoiceAssetEnabled,
            ).map((value) => ({ label: getAssetTypeLabel(value), value })),
          },
    [
      getAssetTypeLabel,
      handleSelectSearchScope,
      isMultiAssetSearchEnabled,
      isTextDocumentEnabled,
      isVoiceAssetEnabled,
      legacyAssetType,
      searchSuggestion,
      translations.searchWithinAssetType,
    ],
  );
  const handleLegacyAssetTypeChange = useCallback(
    (value: string) => {
      if (
        !isDevelopmentItemsAssetType(value, isTextDocumentEnabled, isVoiceAssetEnabled) ||
        value === legacyAssetType
      ) {
        return;
      }
      logDevelopmentItemsAssetTypeChange({
        experience: searchExperience,
        from: assetTypes,
        to: [value],
      });
      if (isArchived) {
        setLegacyIsArchived(false);
      }
      updateQuery({ activeTab: value });
    },
    [
      assetTypes,
      isArchived,
      isTextDocumentEnabled,
      isVoiceAssetEnabled,
      legacyAssetType,
      searchExperience,
      setLegacyIsArchived,
      updateQuery,
    ],
  );
  const clearSearchInput = useCallback(() => {
    setSearchInput('');
  }, []);
  const filters = useDevelopmentItemsFilters({
    assetTypes,
    browseContext,
    clearSearchInput,
    isArchived,
    isMultiAssetSearchEnabled,
    setLegacyIsArchived,
    source,
    sourceLabels,
    updateQuery,
  });
  const { applyAssetTypeQuickFilter } = filters;
  const handleAssetTypeQuickFilterChange = useCallback(
    (value: string) => {
      applyAssetTypeQuickFilter(
        isDevelopmentItemsAssetType(value, isTextDocumentEnabled, isVoiceAssetEnabled)
          ? [value]
          : [],
      );
    },
    [applyAssetTypeQuickFilter, isTextDocumentEnabled, isVoiceAssetEnabled],
  );
  const handleViewChange = useCallback(
    (value: string) => {
      if (isDevelopmentItemsView(value)) {
        if (value === view) {
          return;
        }
        logDevelopmentItemsViewChange({ from: view, to: value });
        setStoredView(value);
        updateQuery({ inventoryView: value }, false);
      }
    },
    [setStoredView, updateQuery, view],
  );
  const handleSortChange = useCallback(
    (value: DevelopmentItemsSort) => {
      updateQuery({ inventorySort: value === DEFAULT_DEVELOPMENT_ITEMS_SORT ? null : value });
    },
    [updateQuery],
  );
  const { listSorting, sortMenu } = useDevelopmentItemsSort({
    browseContext,
    isEnabled: isMultiAssetSearchEnabled,
    isSearching,
    onSortChange: handleSortChange,
    sort,
  });
  const hasActiveFilters = hasActiveDevelopmentItemsInventoryFilters({
    defaultSource,
    query,
    showArchived: isArchived,
    source,
  });
  const isEmptyArchivedView = isArchived && !isSearching && assetTypes.length === 0;
  // Hide the empty page's Next controls while the next page loads.
  const loadingEmptyPage = inventoryQuery.isPlaceholderData && items.length === 0;
  const showResults = scope != null && inventoryQuery.isSuccess && !loadingEmptyPage;
  const showEmptyState = showResults && items.length === 0;
  // A page can contain only hidden items without the entire inventory being empty.
  const hasOtherPages = currentPage > 0 || hasNextResultsPage;

  const inventoryPagination = useMemo<DevelopmentItemsPaginationProps>(
    () => ({
      hasNextPage: inventoryQuery.data?.nextPageToken != null,
      itemCount: items.length,
      labels: {
        firstPage: translations.firstPage,
        lastPage: translations.lastPage,
        nextPage: translations.nextPage,
        previousPage: translations.previousPage,
        range: (start: number, end: number, total: number, hasNextPage: boolean) =>
          hasNextPage
            ? `${start}-${end}`
            : translate('Label.PageRange', {
                pageRange: `${start}-${end}`,
                totalPageCount: `${total}`,
              }),
        rowsPerPage: translations.rowsPerPage,
      },
      onPageChange: (nextPage: number, nextPageToken?: string) => {
        logDevelopmentItemsPagination({
          action: 'page_change',
          from: currentPage + 1,
          to: nextPage + 1,
        });
        setPageTokens(new Map(availablePageTokens));
        updateQuery(
          {
            inventoryPage: nextPage === 0 ? null : nextPage,
            inventoryPageToken: nextPageToken ?? null,
          },
          false,
        );
      },
      onRowsPerPageChange: (nextPageSize: number) => {
        logDevelopmentItemsPagination({
          action: 'page_size_change',
          from: effectivePageSize,
          to: nextPageSize,
        });
        updateQuery({
          inventoryPageSize:
            nextPageSize ===
            (usesLegacyArchivedView ? LEGACY_ARCHIVED_DEFAULT_PAGE_SIZE : DEFAULT_PAGE_SIZE)
              ? null
              : nextPageSize,
        });
      },
      page: currentPage,
      pageSize: effectivePageSize,
      pageTokens: availablePageTokens,
      rowsPerPageOptions: usesLegacyArchivedView
        ? LEGACY_ARCHIVED_PAGE_SIZE_OPTIONS
        : PAGE_SIZE_OPTIONS,
    }),
    [
      availablePageTokens,
      currentPage,
      effectivePageSize,
      inventoryQuery.data?.nextPageToken,
      items.length,
      translate,
      translations.firstPage,
      translations.lastPage,
      translations.nextPage,
      translations.previousPage,
      translations.rowsPerPage,
      updateQuery,
      usesLegacyArchivedView,
    ],
  );

  if (inventoryQuery.isError && isDevelopmentItemsInventoryAccessDenied(inventoryQuery.error)) {
    return <AccessDeniedPage />;
  }

  const bulkUploadControl = (
    <DevelopmentItemsBulkUpload
      groupId={groupId}
      onUploadComplete={handleBulkUploadComplete}
      userId={userId}
    />
  );
  const filterSheetControl = (
    <DevelopmentItemsFilterSheet
      applyLabel={translate('Action.Apply')}
      archiveFilter={{
        activeLabel: translate('Label.Active'),
        archivedLabel: translate('Label.Archived'),
        sectionLabel: translate('Label.Status'),
      }}
      closeLabel={translate('Action.Close')}
      defaultFilters={filters.defaultFilters}
      filters={filters.filters}
      hasActiveFilters={isMultiAssetSearchEnabled && filters.activeFilterChips.length > 0}
      isArchivedViewAvailable={filters.isArchivedViewAvailable}
      onFiltersChange={filters.applyFilters}
      onOpen={filters.logFiltersOpen}
      resetLabel={translate('Action.ResetAll')}
      sourceLabel={translations.inventorySource}
      sourceOptions={sourceOptions}
      title={translations.filterBy}
      triggerLabel={translations.filterBy}
    />
  );
  const searchControl = (
    <DevelopmentItemsScopedSearch
      ariaLabel={translations.search}
      clearLabel={translations.clearSearch}
      onChange={handleSearchChange}
      onClear={handleClearSearch}
      onCommit={commitSearch}
      onDismiss={handleDismissSearch}
      placeholder={translations.search}
      scopeSuggestions={scopeSuggestions}
      value={searchInput}
    />
  );
  const viewControl = (
    <SegmentedControl
      aria-label={translations.viewSelector}
      className='shrink-0 !padding-x-none'
      fillBehaviour='Hug'
      fillStyle='Utility'
      items={viewItems}
      onValueChange={handleViewChange}
      size='Medium'
      value={view}
      variant='Icon'
    />
  );

  return (
    <div
      className={clsx(
        'flex flex-col gap-large width-full min-width-0',
        useTabNavigationSpacing ? 'padding-top-xlarge' : 'padding-top-small',
      )}>
      {/* Held back until the rollout value is known so the header does not swap layouts. */}
      {isSearchExperienceReady &&
        (isMultiAssetSearchEnabled ? (
          <DevelopmentItemsInventoryHeader
            actionControl={bulkUploadControl}
            filterControl={filterSheetControl}
            quickFilterControl={
              <InventoryFilterDropdown
                ariaLabel={translations.assetType}
                className='width-full'
                onChange={handleAssetTypeQuickFilterChange}
                options={quickFilterAssetTypeOptions}
                value={assetType}
              />
            }
            searchControl={searchControl}
            sortControl={
              <DevelopmentItemsSortControl {...sortMenu} ariaLabel={translations.sortBy} />
            }
            title={translate('Label.DevelopmentItems')}
            viewControl={viewControl}
          />
        ) : (
          <DevelopmentItemsToolbar
            actionControl={bulkUploadControl}
            assetTypeControl={
              <InventoryFilterDropdown
                ariaLabel={translations.assetType}
                className={LEGACY_ASSET_TYPE_DROPDOWN_CLASS}
                onChange={handleLegacyAssetTypeChange}
                options={legacyAssetTypeOptions}
                value={legacyAssetType}
              />
            }
            filterControl={filterSheetControl}
            searchControl={searchControl}
            viewControl={viewControl}
          />
        ))}
      <DevelopmentItemsActiveFiltersRow
        chipShape={isMultiAssetSearchEnabled ? 'Pill' : 'Box'}
        chips={filters.activeFilterChips}
        clearFilterLabel={translations.clearFilter}
        onReset={filters.resetFilters}
        resetLabel={translate('Action.ResetAll')}
      />

      {scope == null && (
        <Alert hasCloseAffordance={false} severity='Error' variant='Feedback'>
          <span>
            <strong>{translations.unavailable}</strong>{' '}
            <span>{translations.unavailableDescription}</span>
          </span>
        </Alert>
      )}

      {scope != null && (inventoryQuery.isPending || loadingEmptyPage) && (
        <div className='flex justify-center items-center padding-y-xxlarge'>
          <ProgressCircle ariaLabel={translations.loading} size='Large' variant='Indeterminate' />
        </div>
      )}

      {scope != null && inventoryQuery.isError && !isPageTokenRejected && (
        <Alert
          hasCloseAffordance={false}
          onPrimaryAction={handleRetry}
          primaryActionLabel={translations.retry}
          severity='Error'
          variant='Feedback'>
          <span>
            <strong>{translations.unavailable}</strong>{' '}
            <span>{translations.unavailableDescription}</span>
          </span>
        </Alert>
      )}

      {showEmptyState && hasOtherPages && (
        <DevelopmentItemsEmptyState
          title={translateWithNamespace(
            TranslationNamespace.CommonUIControls,
            'Label.CurrentPage',
            {
              currentPage: String(currentPage + 1),
            },
          )}
          description={translations.noItems}
          actionLabel={translateWithNamespace(TranslationNamespace.CommonUIControls, 'Action.Next')}
          onAction={
            hasNextResultsPage
              ? () =>
                  inventoryPagination.onPageChange(
                    currentPage + 1,
                    availablePageTokens.get(currentPage + 1),
                  )
              : undefined
          }
        />
      )}

      {showEmptyState && !hasOtherPages && !hasActiveFilters && selectedAssetType != null && (
        <DevelopmentItemsLegacyEntryPoints assetType={selectedAssetType} hasItems={false} />
      )}

      {showEmptyState && !hasOtherPages && (hasActiveFilters || selectedAssetType == null) && (
        <DevelopmentItemsEmptyState
          {...(!usesLegacyArchivedView && query.length > 0
            ? {
                actionLabel: translations.clearSearch,
                onAction: handleClearSearch,
              }
            : {})}
          description={
            isEmptyArchivedView
              ? translations.noArchivedItemsDescription
              : selectedAssetType == null && !hasActiveFilters
                ? translations.noDevelopmentItemsDescription
                : translations.noItemsDescription
          }
          title={
            isEmptyArchivedView
              ? translations.noArchivedItems
              : selectedAssetType == null && !hasActiveFilters
                ? translations.noDevelopmentItems
                : translations.noItems
          }
        />
      )}

      {!isArchived &&
        scope != null &&
        inventoryQuery.isSuccess &&
        items.length > 0 &&
        selectedAssetType != null && (
          <DevelopmentItemsLegacyEntryPoints assetType={selectedAssetType} hasItems />
        )}

      {scope != null && inventoryQuery.isSuccess && items.length > 0 && view === 'grid' && (
        <DevelopmentItemsGrid
          archivableAssetIds={archivableAssetIds}
          getAssetTypeLabel={getMixedResultsAssetTypeLabel}
          getAssetDetailsUrl={getAssetDetailsUrl}
          getConfigureAssetUrl={getConfigureAssetUrl}
          getItemUrl={getItemUrl}
          items={items}
          onArchiveStateChange={handleArchiveStateChange}
          onSelectItem={handleSelectItem}
          packageLabel={translations.package}
          pageNumber={currentPage + 1}
          pageSize={effectivePageSize}
          thumbnailUrls={thumbnailUrls}
          toolboxIdsByAssetId={toolboxIdsByAssetId}
          versionLabels={itemVersionLabels}
        />
      )}

      {scope != null && inventoryQuery.isSuccess && items.length > 0 && view === 'list' && (
        <DevelopmentItemsList
          archivableAssetIds={archivableAssetIds}
          getAssetTypeLabel={getListAssetTypeLabel}
          getCreatorName={getListCreatorName}
          getSourceLabel={getSourceLabel}
          getAssetDetailsUrl={getAssetDetailsUrl}
          getConfigureAssetUrl={getConfigureAssetUrl}
          getItemUrl={getItemUrl}
          items={items}
          labels={listLabels}
          limitsNameWidth={isMultiAssetSearchEnabled}
          onArchiveStateChange={handleArchiveStateChange}
          onSelectItem={handleSelectItem}
          pagination={inventoryPagination}
          sorting={listSorting}
          thumbnailUrls={thumbnailUrls}
          toolboxIdsByAssetId={toolboxIdsByAssetId}
          versionLabels={itemVersionLabels}
        />
      )}

      {showResults && (view === 'grid' || items.length === 0) && (
        <DevelopmentItemsPagination {...inventoryPagination} />
      )}
    </div>
  );
};

export default withTranslation(DevelopmentItemsInventory, [
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Controls,
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
  TranslationNamespace.Navigation,
  TranslationNamespace.Table,
  TranslationNamespace.CommonUIControls,
]);
