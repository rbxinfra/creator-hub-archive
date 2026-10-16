import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import formatEnglishWithArgs from '@modules/analytics-translations/formatEnglishWithArgs';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const useDevelopmentItemsInventoryTranslations = () => {
  const intl = useTranslation();
  const { translate } = intl;
  const { tPendingTranslation: translatePending } = useTranslationWrapper(intl);
  const tPendingTranslation = useCallback<typeof translatePending>(
    (english, description, key, args) => {
      const translated = translatePending(english, description, key, args);
      return translated.length > 0 ? translated : formatEnglishWithArgs(english, args);
    },
    [translatePending],
  );

  const assetIdWithValue = useCallback(
    (assetId: number) =>
      translate('Label.AssetIDWithValue', {
        assetId: assetId.toString(),
      }),
    [translate],
  );
  const clearFilter = useCallback(
    (filterLabel: string) =>
      tPendingTranslation(
        'Clear {filterLabel}',
        'Accessible label for removing an active Development Items filter chip.',
        translationKey('Action.DevelopmentItems.ClearFilter', TranslationNamespace.Creations),
        { filterLabel },
      ),
    [tPendingTranslation],
  );
  const inventorySourceFilter = useCallback(
    (source: string) =>
      tPendingTranslation(
        'Source: {source}',
        'Active filter chip describing the selected Development Items source.',
        translationKey(
          'Label.DevelopmentItems.InventorySourceFilter',
          TranslationNamespace.Creations,
        ),
        { source },
      ),
    [tPendingTranslation],
  );
  const assetTypesWithMore = useCallback(
    (assetTypes: string, count: number) =>
      tPendingTranslation(
        '{assetTypes}, +{count} more',
        'Active filter chip listing the first selected Development Items asset types, then how many more are selected.',
        translationKey('Label.DevelopmentItems.AssetTypesWithMore', TranslationNamespace.Creations),
        { assetTypes, count: count.toString() },
      ),
    [tPendingTranslation],
  );
  const assetTypeCount = useCallback(
    (count: number) =>
      tPendingTranslation(
        '{count} types',
        'Asset type filter text when the creator selects more than one Development Items asset type.',
        translationKey('Label.DevelopmentItems.AssetTypeCount', TranslationNamespace.Creations),
        { count: count.toString() },
      ),
    [tPendingTranslation],
  );
  const searchSuggestion = useCallback(
    (query: string, assetType: string) =>
      tPendingTranslation(
        '{query} in {assetType}',
        'Scoped-search suggestion that searches for a query within a Development Items asset type.',
        translationKey('Label.DevelopmentItems.SearchSuggestion', TranslationNamespace.Creations),
        { assetType, query },
      ),
    [tPendingTranslation],
  );
  return {
    actions: tPendingTranslation(
      'Actions',
      'Development Items table column and accessible label for item actions.',
      translationKey('Label.DevelopmentItems.Actions', TranslationNamespace.Creations),
    ),
    acquiredFromStore: translate('Label.CreatorStore'),
    allAssetTypes: tPendingTranslation(
      'All Types',
      'Asset type filter text when every Development Items asset type is included.',
      translationKey('Label.DevelopmentItems.AllAssetTypes', TranslationNamespace.Creations),
    ),
    allSources: tPendingTranslation(
      'Any',
      'Source filter option that includes every Development Items source.',
      translationKey('Label.DevelopmentItems.AllSources', TranslationNamespace.Creations),
    ),
    assetId: translate('Label.AssetID'),
    assetIdWithValue,
    assetTypeCount,
    assetTypesWithMore,
    assetType: tPendingTranslation(
      'Asset type',
      'Accessible label for the Development Items asset type filter.',
      translationKey('Label.DevelopmentItems.AssetType', TranslationNamespace.Creations),
    ),
    breadcrumbs: tPendingTranslation(
      'Breadcrumbs',
      'Accessible label for the page path shown above the Development Items page.',
      translationKey('Label.DevelopmentItems.Breadcrumbs', TranslationNamespace.Creations),
    ),
    dateCreated: tPendingTranslation(
      'Date created',
      'Development Items table column showing when an asset was created.',
      translationKey('Label.DevelopmentItems.DateCreated', TranslationNamespace.Creations),
    ),
    clearFilter,
    clearSearch: tPendingTranslation(
      'Clear search',
      'Accessible label and action for clearing the Development Items search query.',
      translationKey('Action.DevelopmentItems.ClearSearch', TranslationNamespace.Creations),
    ),
    filterBy: translate('Label.FilterBy'),
    firstPage: tPendingTranslation(
      'First page',
      'Accessible label for the Development Items pagination first-page button.',
      translationKey('Action.DevelopmentItems.FirstPage', TranslationNamespace.Creations),
    ),
    grid: tPendingTranslation(
      'Grid',
      'Accessible label for the Development Items grid view.',
      translationKey('Label.DevelopmentItems.GridView', TranslationNamespace.Creations),
    ),
    inventorySource: tPendingTranslation(
      'Source',
      'Label for the Development Items source filter and table column.',
      translationKey('Label.DevelopmentItems.InventorySource', TranslationNamespace.Creations),
    ),
    inventorySourceFilter,
    lastPage: tPendingTranslation(
      'Last page',
      'Accessible label for the Development Items pagination last-page button.',
      translationKey('Action.DevelopmentItems.LastPage', TranslationNamespace.Creations),
    ),
    lastUpdated: translate('Label.LastUpdated'),
    list: tPendingTranslation(
      'List',
      'Accessible label for the Development Items list view.',
      translationKey('Label.DevelopmentItems.ListView', TranslationNamespace.Creations),
    ),
    loading: translate('Label.Loading'),
    name: translate('Label.Name'),
    nextPage: tPendingTranslation(
      'Next page',
      'Accessible label for the Development Items pagination next-page button.',
      translationKey('Action.DevelopmentItems.NextPage', TranslationNamespace.Creations),
    ),
    noArchivedItemsDescription: tPendingTranslation(
      'Items you archive will show up here.',
      'Guidance shown when the Development Items Archived folder is empty.',
      translationKey(
        'Description.DevelopmentItems.NoArchivedItems',
        TranslationNamespace.Creations,
      ),
    ),
    noArchivedItems: tPendingTranslation(
      'No archived items',
      'Heading shown when the Development Items Archived folder is empty.',
      translationKey('Heading.DevelopmentItems.NoArchivedItems', TranslationNamespace.Creations),
    ),
    noDevelopmentItemsDescription: tPendingTranslation(
      'Upload assets to see them here.',
      'Guidance shown when the creator has no Development Items across all asset types.',
      translationKey(
        'Description.DevelopmentItems.NoDevelopmentItems',
        TranslationNamespace.Creations,
      ),
    ),
    noDevelopmentItems: tPendingTranslation(
      'No development items yet',
      'Heading shown when the creator has no Development Items across all asset types.',
      translationKey('Heading.DevelopmentItems.NoDevelopmentItems', TranslationNamespace.Creations),
    ),
    noItemsDescription: tPendingTranslation(
      'Try another search or filter.',
      'Guidance shown when no Development Items match the current query and filters.',
      translationKey('Description.DevelopmentItems.NoItemsFound', TranslationNamespace.Creations),
    ),
    noItems: tPendingTranslation(
      'No items found',
      'Heading shown when no Development Items match the current query and filters.',
      translationKey('Heading.DevelopmentItems.NoItemsFound', TranslationNamespace.Creations),
    ),
    package: tPendingTranslation(
      'Package',
      'Accessible label for the package indicator on a Development Item thumbnail.',
      translationKey('Label.DevelopmentItems.Package', TranslationNamespace.Creations),
    ),
    previousPage: tPendingTranslation(
      'Previous page',
      'Accessible label for the Development Items pagination previous-page button.',
      translationKey('Action.DevelopmentItems.PreviousPage', TranslationNamespace.Creations),
    ),
    retry: translate('Action.Retry'),
    rowsPerPage: translate('Label.RowsPerPage'),
    search: translate('Label.Search'),
    searchSuggestion,
    searchWithinAssetType: tPendingTranslation(
      'Search within asset type',
      'Accessible label for Development Items scoped-search suggestions.',
      translationKey(
        'Label.DevelopmentItems.SearchWithinAssetType',
        TranslationNamespace.Creations,
      ),
    ),
    sortBestMatch: tPendingTranslation(
      'Sort by: Best match',
      'Development Items sort shown while a search query ranks results by relevance.',
      translationKey('Label.DevelopmentItems.SortByBestMatch', TranslationNamespace.Creations),
    ),
    sortBy: tPendingTranslation(
      'Sort by',
      'Accessible label for the Development Items sort selector.',
      translationKey('Label.DevelopmentItems.SortBy', TranslationNamespace.Creations),
    ),
    sortDateAddedAsc: tPendingTranslation(
      'Sort by: Date added (Asc)',
      'Development Items sort option listing the earliest created assets first. Asc is short for ascending.',
      translationKey('Label.DevelopmentItems.SortByDateAddedAsc', TranslationNamespace.Creations),
    ),
    sortDateAddedDesc: tPendingTranslation(
      'Sort by: Date added (Desc)',
      'Development Items sort option listing the most recently created assets first. Desc is short for descending.',
      translationKey('Label.DevelopmentItems.SortByDateAddedDesc', TranslationNamespace.Creations),
    ),
    sortUpdatedAsc: tPendingTranslation(
      'Sort by: Updated (Asc)',
      'Development Items sort option listing the least recently updated assets first. Asc is short for ascending.',
      translationKey('Label.DevelopmentItems.SortByUpdatedAsc', TranslationNamespace.Creations),
    ),
    sortUpdatedDesc: tPendingTranslation(
      'Sort by: Updated (Desc)',
      'Development Items sort option listing the most recently updated assets first. Desc is short for descending.',
      translationKey('Label.DevelopmentItems.SortByUpdatedDesc', TranslationNamespace.Creations),
    ),
    sharedWithMe: tPendingTranslation(
      'Shared with me',
      'Source filter option for Development Items shared with the current creator.',
      translationKey('Label.DevelopmentItems.SharedWithMe', TranslationNamespace.Creations),
    ),
    showHiddenBreadcrumbs: tPendingTranslation(
      'Show hidden pages',
      'Accessible label for the button that expands collapsed pages in the Development Items breadcrumbs.',
      translationKey(
        'Action.DevelopmentItems.ShowHiddenBreadcrumbs',
        TranslationNamespace.Creations,
      ),
    ),
    unavailableDescription: tPendingTranslation(
      'Try again in a moment.',
      'Guidance shown when the Development Items inventory cannot be loaded.',
      translationKey(
        'Description.DevelopmentItems.InventoryUnavailable',
        TranslationNamespace.Creations,
      ),
    ),
    unavailable: tPendingTranslation(
      'Inventory is unavailable',
      'Heading shown when the Development Items inventory cannot be loaded.',
      translationKey(
        'Heading.DevelopmentItems.InventoryUnavailable',
        TranslationNamespace.Creations,
      ),
    ),
    viewSelector: tPendingTranslation(
      'Choose grid or list view',
      'Accessible label for the Development Items view selector.',
      translationKey('Label.DevelopmentItems.ViewSelector', TranslationNamespace.Creations),
    ),
    uploadedByMe: tPendingTranslation(
      'Uploaded',
      'Source filter option for Development Items uploaded by the current creator.',
      translationKey('Label.DevelopmentItems.UploadedByMe', TranslationNamespace.Creations),
    ),
  };
};

export default useDevelopmentItemsInventoryTranslations;
