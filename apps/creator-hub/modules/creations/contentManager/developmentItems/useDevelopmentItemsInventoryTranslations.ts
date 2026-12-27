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
  const versionNumber = useCallback(
    (version: number) =>
      tPendingTranslation(
        'v{version}',
        'Short label for the latest version number of a Development Items asset, such as v2.',
        translationKey('Label.DevelopmentItems.VersionNumber', TranslationNamespace.Creations),
        { version: version.toString() },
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
      'All types',
      'Asset type filter option that includes every Development Items asset type.',
      translationKey('Label.DevelopmentItems.AllAssetTypes', TranslationNamespace.Creations),
    ),
    allSources: tPendingTranslation(
      'Any',
      'Source filter option that includes every Development Items source.',
      translationKey('Label.DevelopmentItems.AllSources', TranslationNamespace.Creations),
    ),
    assetId: translate('Label.AssetID'),
    assetIdWithValue,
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
    creator: tPendingTranslation(
      'Creator',
      'Development Items table column showing the user or group that created an asset.',
      translationKey('Label.DevelopmentItems.Creator', TranslationNamespace.Creations),
    ),
    dateCreated: tPendingTranslation(
      'Date created',
      'Development Items table column showing when an asset was created.',
      translationKey('Label.DevelopmentItems.DateCreated', TranslationNamespace.Creations),
    ),
    draft: tPendingTranslation(
      'Draft',
      'Muted label after a Development Items version number when that version is not published yet.',
      translationKey('Label.DevelopmentItems.Draft', TranslationNamespace.Creations),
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
    learnMore: translate('Label.LearnMore'),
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
    restrictedContent: tPendingTranslation(
      'Restricted content',
      'Title of the popover that explains the warning on a Development Items asset rejected by moderation.',
      translationKey('Heading.DevelopmentItems.RestrictedContent', TranslationNamespace.Creations),
    ),
    restrictedContentDescription: tPendingTranslation(
      "This asset is against Roblox Community Standards and can't be used. The author can request an appeal.",
      'Body of the popover that explains the warning on a Development Items asset rejected by moderation.',
      translationKey(
        'Description.DevelopmentItems.RestrictedContent',
        TranslationNamespace.Creations,
      ),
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
    sortCreatedNewest: tPendingTranslation(
      'Sort by: Created (newest)',
      'Development Items sort option listing the most recently created assets first.',
      translationKey('Label.DevelopmentItems.SortByCreatedNewest', TranslationNamespace.Creations),
    ),
    sortCreatedOldest: tPendingTranslation(
      'Sort by: Created (oldest)',
      'Development Items sort option listing the earliest created assets first.',
      translationKey('Label.DevelopmentItems.SortByCreatedOldest', TranslationNamespace.Creations),
    ),
    sortUpdatedNewest: tPendingTranslation(
      'Sort by: Updated (newest)',
      'Development Items sort option listing the most recently updated assets first.',
      translationKey('Label.DevelopmentItems.SortByUpdatedNewest', TranslationNamespace.Creations),
    ),
    sortUpdatedOldest: tPendingTranslation(
      'Sort by: Updated (oldest)',
      'Development Items sort option listing the least recently updated assets first.',
      translationKey('Label.DevelopmentItems.SortByUpdatedOldest', TranslationNamespace.Creations),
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
    voice: tPendingTranslation(
      'Voice',
      'Singular asset type for a Voice in Development Items and experience permissions.',
      translationKey('Label.Voice', TranslationNamespace.AssetTypes),
    ),
    voices: tPendingTranslation(
      'Voices',
      'Plural label for Voice assets in Development Items.',
      translationKey('Label.Voices', TranslationNamespace.AssetTypes),
    ),
    uploadedByMe: tPendingTranslation(
      'Uploaded',
      'Source filter option for Development Items uploaded by the current creator.',
      translationKey('Label.DevelopmentItems.UploadedByMe', TranslationNamespace.Creations),
    ),
    version: tPendingTranslation(
      'Version',
      'Development Items table column showing the latest version of an asset and whether it is a draft.',
      translationKey('Label.DevelopmentItems.Version', TranslationNamespace.Creations),
    ),
    versionNumber,
    violation: tPendingTranslation(
      'Violation',
      'Tooltip and accessible label for the warning on a Development Items asset rejected by moderation. Clicking it explains the rejection.',
      translationKey('Label.DevelopmentItems.Violation', TranslationNamespace.Creations),
    ),
  };
};

export default useDevelopmentItemsInventoryTranslations;
