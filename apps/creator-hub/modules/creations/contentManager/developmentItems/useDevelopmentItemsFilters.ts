import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import type { DevelopmentItemsActiveFilterChip } from './components/DevelopmentItemsActiveFiltersRow';
import type { DevelopmentItemsSheetFilters } from './components/DevelopmentItemsFilterSheet';
import {
  logDevelopmentItemsAssetTypeChange,
  logDevelopmentItemsFilter,
  type DevelopmentItemsBrowseContext,
  type DevelopmentItemsFilterName,
} from './developmentItemsAnalytics';
import {
  DevelopmentItemsAssetTypeFilter,
  DevelopmentItemsStatusFilter,
  getDefaultDevelopmentItemsSource,
  isDevelopmentItemArchivedViewAvailable,
  isDevelopmentItemsArchivedViewAvailable,
  type DevelopmentItemsAssetTypesSelection,
  type DevelopmentItemsSourceSelection,
} from './developmentItemsInventoryUtils';
import useDevelopmentItemsInventoryTranslations from './useDevelopmentItemsInventoryTranslations';

const NO_ASSET_TYPES: DevelopmentItemsAssetTypesSelection = [];
const VISIBLE_ASSET_TYPE_CHIP_COUNT = 3;

type DevelopmentItemsFilterAction =
  | 'apply'
  | 'clear_archived'
  | 'clear_asset_type'
  | 'clear_source'
  | 'quick_filter'
  | 'reset';

export type DevelopmentItemsFiltersQueryUpdates = Partial<
  Record<
    | 'inventoryAssetType'
    | 'inventoryAssetTypes'
    | 'inventoryQuery'
    | 'inventorySource'
    | 'inventoryStatus',
    string | null
  >
>;

type UseDevelopmentItemsFiltersParams = {
  assetTypes: DevelopmentItemsAssetTypesSelection;
  browseContext: DevelopmentItemsBrowseContext;
  clearSearchInput: () => void;
  getAssetTypeLabel: (assetType: CreatorInventoryAssetType) => string;
  isArchived: boolean;
  isMultiAssetSearchEnabled: boolean;
  /** The legacy experience keeps Archived in the Creations filters instead of the URL. */
  setLegacyIsArchived: (isArchived: boolean) => void;
  source: DevelopmentItemsSourceSelection;
  sourceLabels: Record<DevelopmentItemsSourceSelection, string>;
  updateQuery: (updates: DevelopmentItemsFiltersQueryUpdates) => void;
};

/**
 * Filter sheet, asset type quick filter, and active filter chips state. The legacy experience picks
 * its single asset type outside the sheet, so the sheet only changes asset types with multi asset
 * search on.
 */
const useDevelopmentItemsFilters = ({
  assetTypes,
  browseContext,
  clearSearchInput,
  getAssetTypeLabel,
  isArchived,
  isMultiAssetSearchEnabled,
  setLegacyIsArchived,
  source,
  sourceLabels,
  updateQuery,
}: UseDevelopmentItemsFiltersParams) => {
  const { translate } = useTranslation();
  const { assetTypesWithMore, inventorySourceFilter } = useDevelopmentItemsInventoryTranslations();
  const isArchivedViewAvailable = useCallback(
    (nextAssetTypes: DevelopmentItemsAssetTypesSelection) =>
      isDevelopmentItemsArchivedViewAvailable(nextAssetTypes, isMultiAssetSearchEnabled),
    [isMultiAssetSearchEnabled],
  );
  const defaultSource = getDefaultDevelopmentItemsSource(isMultiAssetSearchEnabled);
  // The archived view ignores source, so multi asset search drops it rather than bringing it back
  // when Archived is cleared.
  const filters = useMemo<DevelopmentItemsSheetFilters>(
    () => ({
      assetTypes,
      showArchived: isArchived,
      source: isMultiAssetSearchEnabled && isArchived ? defaultSource : source,
    }),
    [assetTypes, defaultSource, isArchived, isMultiAssetSearchEnabled, source],
  );
  const updateFilters = useCallback(
    (nextFilters: DevelopmentItemsSheetFilters, action: DevelopmentItemsFilterAction) => {
      const nextAssetTypes = !isMultiAssetSearchEnabled
        ? assetTypes
        : nextFilters.showArchived
          ? nextFilters.assetTypes.filter(isDevelopmentItemArchivedViewAvailable)
          : nextFilters.assetTypes;
      const nextSource =
        isMultiAssetSearchEnabled && nextFilters.showArchived ? defaultSource : nextFilters.source;
      const assetTypesChanged = nextAssetTypes.join(',') !== assetTypes.join(',');
      const sourceChanged = nextSource !== source;
      const archiveStatusChanged = nextFilters.showArchived !== isArchived;
      if (!assetTypesChanged && !sourceChanged && !archiveStatusChanged) {
        return;
      }
      if (assetTypesChanged) {
        logDevelopmentItemsAssetTypeChange({
          experience: browseContext.experience,
          from: assetTypes,
          to: nextAssetTypes,
        });
      }
      const changedFilters: DevelopmentItemsFilterName[] = [
        ...(assetTypesChanged ? (['asset_type'] as const) : []),
        ...(sourceChanged ? (['source'] as const) : []),
        ...(archiveStatusChanged ? (['status'] as const) : []),
      ];
      logDevelopmentItemsFilter({
        ...browseContext,
        action,
        assetTypes: nextAssetTypes,
        changedFilters,
        showArchived: nextFilters.showArchived,
        source: nextSource,
      });

      const queryUpdates: DevelopmentItemsFiltersQueryUpdates = {};
      if (assetTypesChanged) {
        queryUpdates.inventoryAssetType = null;
        queryUpdates.inventoryAssetTypes =
          nextAssetTypes.length === 0
            ? DevelopmentItemsAssetTypeFilter.All
            : nextAssetTypes.join(',');
      }
      if (sourceChanged) {
        queryUpdates.inventorySource = nextSource === defaultSource ? null : nextSource;
      }
      if (archiveStatusChanged && isMultiAssetSearchEnabled) {
        queryUpdates.inventoryStatus = nextFilters.showArchived
          ? DevelopmentItemsStatusFilter.Archived
          : null;
      }
      if (archiveStatusChanged && nextFilters.showArchived && !isMultiAssetSearchEnabled) {
        clearSearchInput();
        queryUpdates.inventoryQuery = null;
      }

      updateQuery(queryUpdates);
      if (archiveStatusChanged && !isMultiAssetSearchEnabled) {
        setLegacyIsArchived(nextFilters.showArchived);
      }
    },
    [
      assetTypes,
      browseContext,
      clearSearchInput,
      defaultSource,
      isArchived,
      isMultiAssetSearchEnabled,
      setLegacyIsArchived,
      source,
      updateQuery,
    ],
  );
  const defaultFilters = useMemo<DevelopmentItemsSheetFilters>(
    () => ({
      assetTypes: isMultiAssetSearchEnabled ? NO_ASSET_TYPES : assetTypes,
      showArchived: false,
      source: defaultSource,
    }),
    [assetTypes, defaultSource, isMultiAssetSearchEnabled],
  );
  const applyFilters = useCallback(
    (nextFilters: DevelopmentItemsSheetFilters) => {
      const isReset =
        nextFilters.assetTypes.join(',') === defaultFilters.assetTypes.join(',') &&
        nextFilters.source === defaultFilters.source &&
        nextFilters.showArchived === defaultFilters.showArchived;
      updateFilters(nextFilters, isReset ? 'reset' : 'apply');
    },
    [defaultFilters, updateFilters],
  );
  const applyAssetTypeQuickFilter = useCallback(
    (nextAssetTypes: readonly CreatorInventoryAssetType[]) => {
      updateFilters(
        {
          ...filters,
          assetTypes: nextAssetTypes,
          showArchived: filters.showArchived && isArchivedViewAvailable(nextAssetTypes),
        },
        'quick_filter',
      );
    },
    [filters, isArchivedViewAvailable, updateFilters],
  );
  const logFiltersOpen = useCallback(() => {
    logDevelopmentItemsFilter({ ...browseContext, action: 'open' });
  }, [browseContext]);
  const resetFilters = useCallback(() => {
    updateFilters(defaultFilters, 'reset');
  }, [defaultFilters, updateFilters]);
  const clearSourceFilter = useCallback(() => {
    updateFilters({ ...filters, source: defaultSource }, 'clear_source');
  }, [defaultSource, filters, updateFilters]);
  const clearAssetTypeFilter = useCallback(() => {
    updateFilters(
      {
        ...filters,
        assetTypes: NO_ASSET_TYPES,
        showArchived: filters.showArchived && isArchivedViewAvailable(NO_ASSET_TYPES),
      },
      'clear_asset_type',
    );
  }, [filters, isArchivedViewAvailable, updateFilters]);
  const clearArchivedFilter = useCallback(() => {
    updateFilters({ ...filters, showArchived: false }, 'clear_archived');
  }, [filters, updateFilters]);
  const activeFilterChips = useMemo<DevelopmentItemsActiveFilterChip[]>(() => {
    const chips: DevelopmentItemsActiveFilterChip[] = [];
    if (isMultiAssetSearchEnabled && assetTypes.length > 0) {
      const visibleAssetTypes = assetTypes
        .slice(0, VISIBLE_ASSET_TYPE_CHIP_COUNT)
        .map(getAssetTypeLabel)
        .join(', ');
      const remainingAssetTypeCount = assetTypes.length - VISIBLE_ASSET_TYPE_CHIP_COUNT;
      chips.push({
        id: 'inventory-asset-type',
        label:
          remainingAssetTypeCount > 0
            ? assetTypesWithMore(visibleAssetTypes, remainingAssetTypeCount)
            : visibleAssetTypes,
        onClear: clearAssetTypeFilter,
      });
    }
    if (!isArchived && source !== defaultSource) {
      chips.push({
        id: 'inventory-source',
        label: isMultiAssetSearchEnabled
          ? sourceLabels[source]
          : inventorySourceFilter(sourceLabels[source]),
        onClear: clearSourceFilter,
      });
    }
    if (isArchived) {
      chips.push({
        id: 'inventory-archived',
        label: translate('Label.Archived'),
        onClear: clearArchivedFilter,
      });
    }
    return chips;
  }, [
    assetTypes,
    assetTypesWithMore,
    clearArchivedFilter,
    clearAssetTypeFilter,
    clearSourceFilter,
    defaultSource,
    getAssetTypeLabel,
    inventorySourceFilter,
    isArchived,
    isMultiAssetSearchEnabled,
    source,
    sourceLabels,
    translate,
  ]);

  return {
    activeFilterChips,
    applyAssetTypeQuickFilter,
    applyFilters,
    defaultFilters,
    filters,
    isArchivedViewAvailable,
    logFiltersOpen,
    resetFilters,
  };
};

export default useDevelopmentItemsFilters;
