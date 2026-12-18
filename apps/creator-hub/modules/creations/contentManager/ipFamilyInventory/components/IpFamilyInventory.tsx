import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { Alert, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import useTextDocumentGate from '../../../home/hooks/useTextDocumentGate';
import DevelopmentItemsEmptyState from '../../developmentItems/components/DevelopmentItemsEmptyState';
import DevelopmentItemsList from '../../developmentItems/components/DevelopmentItemsList';
import type { DevelopmentItemsListLabels } from '../../developmentItems/components/DevelopmentItemsList';
import DevelopmentItemsPagination from '../../developmentItems/components/DevelopmentItemsPagination';
import type { DevelopmentItemsPaginationProps } from '../../developmentItems/components/DevelopmentItemsPagination';
import DevelopmentItemsScopedSearch from '../../developmentItems/components/DevelopmentItemsScopedSearch';
import DevelopmentItemsToolbar from '../../developmentItems/components/DevelopmentItemsToolbar';
import InventoryFilterDropdown from '../../developmentItems/components/InventoryFilterDropdown';
import {
  DevelopmentItemsAssetTypeFilter,
  developmentItemsAssetTypeLabelKeys,
  developmentItemsItemAssetTypeLabelKeys,
  getDevelopmentItemsAssetTypes,
  hasDevelopmentItemCreatorStorePage,
  hasDevelopmentItemThumbnail,
  isDevelopmentItemsAssetTypeSelection,
  type DevelopmentItemsAssetTypeSelection,
  type DevelopmentItemsInventoryItem,
} from '../../developmentItems/developmentItemsInventoryUtils';
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
} from '../../developmentItems/useDevelopmentItemsInventory';
import useDevelopmentItemsInventoryTranslations from '../../developmentItems/useDevelopmentItemsInventoryTranslations';
import useDevelopmentItemThumbnailUrls from '../../developmentItems/useDevelopmentItemThumbnailUrls';
import useDevelopmentItemToolboxIds, {
  EMPTY_TOOLBOX_IDS,
} from '../../developmentItems/useDevelopmentItemToolboxIds';
import useIpFamilyInventory from '../hooks/useIpFamilyInventory';
import useIpFamilyInventoryEditableAssetIds from '../hooks/useIpFamilyInventoryEditableAssetIds';

const EMPTY_ITEMS: readonly DevelopmentItemsInventoryItem[] = [];
// The IP family inventory cannot be archived from this page, so no item is archivable.
const EMPTY_ARCHIVABLE_ASSET_IDS: ReadonlySet<number> = new Set();
const IP_INVENTORY_ANALYTICS_SURFACE = 'ip_inventory';
const ASSET_TYPE_DROPDOWN_CLASS = '[width:192px]';
const noop = (): void => undefined;

export type IpFamilyInventoryProps = {
  ipFamilyId: string;
};

const createFirstPageTokens = () => new Map<number, string | undefined>([[0, undefined]]);

const IpFamilyInventory: FunctionComponent<IpFamilyInventoryProps> = ({ ipFamilyId }) => {
  const router = useRouter();
  const { user } = useAuthentication();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const translations = useDevelopmentItemsInventoryTranslations();
  const isTextDocumentEnabled = useTextDocumentGate();

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [pageTokens, setPageTokens] = useState(createFirstPageTokens);
  // The search text is applied on Enter, so typing does not send a request per keystroke.
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [assetType, setAssetType] = useState<DevelopmentItemsAssetTypeSelection>(
    DevelopmentItemsAssetTypeFilter.All,
  );

  const requestAssetTypes = useMemo(
    () =>
      assetType === DevelopmentItemsAssetTypeFilter.All
        ? getDevelopmentItemsAssetTypes(isTextDocumentEnabled)
        : [assetType],
    [assetType, isTextDocumentEnabled],
  );
  const pageToken = pageTokens.get(page);
  const inventoryQuery = useIpFamilyInventory({
    assetTypes: requestAssetTypes,
    // Waiting for the Text Document gate keeps an All request from caching a page without Text Documents.
    enabled: assetType !== DevelopmentItemsAssetTypeFilter.All || isTextDocumentEnabled != null,
    ipFamilyId,
    pageSize,
    pageToken,
    query,
  });
  const { refetch } = inventoryQuery;
  // Placeholder data belongs to the previous page, so its cursor cannot be used for the next one.
  const nextPageToken = inventoryQuery.isPlaceholderData
    ? undefined
    : inventoryQuery.data?.nextPageToken;
  const pageItems = inventoryQuery.data?.items ?? EMPTY_ITEMS;
  const pageAssetIds = useMemo(() => pageItems.map((item) => item.assetId), [pageItems]);
  const {
    data: editableAssetIds,
    isError: isEditCheckFailed,
    isLoading: isEditCheckLoading,
  } = useIpFamilyInventoryEditableAssetIds({
    assetIds: pageAssetIds,
    userId: user?.id,
  });
  // IP family items are all sourced as Created, so Configure uses the viewer's asset Edit
  // permission instead of the source. Without a result after a failed check, Configure enforces
  // Edit itself.
  const canConfigureItem = useCallback(
    (item: DevelopmentItemsInventoryItem) =>
      editableAssetIds?.has(item.assetId) ?? isEditCheckFailed,
    [editableAssetIds, isEditCheckFailed],
  );

  const availablePageTokens = useMemo(() => {
    const nextTokens = new Map(pageTokens);
    if (nextPageToken != null) {
      nextTokens.set(page + 1, nextPageToken);
    }
    return nextTokens;
  }, [nextPageToken, page, pageTokens]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPageTokens(new Map(availablePageTokens));
      setPage(nextPage);
    },
    [availablePageTokens],
  );
  const resetToFirstPage = useCallback(() => {
    setPage(0);
    setPageTokens(createFirstPageTokens());
  }, []);
  const handleRowsPerPageChange = useCallback(
    (nextPageSize: number) => {
      setPageSize(nextPageSize);
      resetToFirstPage();
    },
    [resetToFirstPage],
  );
  const handleAssetTypeChange = useCallback(
    (value: string) => {
      if (isDevelopmentItemsAssetTypeSelection(value, isTextDocumentEnabled)) {
        setAssetType(value);
        resetToFirstPage();
      }
    },
    [isTextDocumentEnabled, resetToFirstPage],
  );
  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  const isFiltering = query.length > 0 || assetType !== DevelopmentItemsAssetTypeFilter.All;
  const hasPageItems = pageItems.length > 0;
  const showsEmptyInventory =
    inventoryQuery.isSuccess &&
    !hasPageItems &&
    !isFiltering &&
    page === 0 &&
    nextPageToken == null;
  const showsList = inventoryQuery.isSuccess && hasPageItems;
  const showsNoMatches = inventoryQuery.isSuccess && !hasPageItems && !showsEmptyInventory;

  const getAssetTypeLabel = useCallback(
    (value: CreatorInventoryAssetType | undefined) =>
      value == null
        ? translate('Label.Unknown')
        : translate(developmentItemsAssetTypeLabelKeys[value]),
    [translate],
  );
  const getItemAssetTypeLabel = useCallback(
    (value: CreatorInventoryAssetType | undefined) =>
      value == null
        ? translate('Label.Unknown')
        : translate(developmentItemsItemAssetTypeLabelKeys[value]),
    [translate],
  );
  const availableAssetTypes = useMemo(
    () => getDevelopmentItemsAssetTypes(isTextDocumentEnabled),
    [isTextDocumentEnabled],
  );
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

  const getConfigureAssetUrl = useCallback(
    (item: DevelopmentItemsInventoryItem) =>
      creatorHub.dashboard.getConfigureCreatorStoreItemUrl(item.assetId),
    [],
  );
  const getAssetDetailsUrl = useCallback(
    (item: DevelopmentItemsInventoryItem) => creatorHub.creatorStore.getAssetUrl(item.assetId),
    [],
  );
  const getItemUrl = useCallback(
    (item: DevelopmentItemsInventoryItem) => {
      // Clicks before the Edit check resolves would otherwise send an owner to the Creator Store page.
      if (isEditCheckLoading) {
        return undefined;
      }
      if (canConfigureItem(item)) {
        return getConfigureAssetUrl(item);
      }
      if (!hasDevelopmentItemCreatorStorePage(item.assetType)) {
        return undefined;
      }
      return getAssetDetailsUrl(item);
    },
    [canConfigureItem, getAssetDetailsUrl, getConfigureAssetUrl, isEditCheckLoading],
  );
  const handleSelectItem = useCallback(
    (item: DevelopmentItemsInventoryItem) => {
      const url = getItemUrl(item);
      if (url == null) {
        return;
      }
      void router.push(url);
    },
    [getItemUrl, router],
  );

  // Thumbnails and Toolbox IDs follow the loaded page.
  const thumbnailAssetIds = useMemo(
    () =>
      pageItems
        .filter((item) => hasDevelopmentItemThumbnail(item.assetType))
        .map((item) => item.assetId),
    [pageItems],
  );
  const { data: thumbnailUrls } = useDevelopmentItemThumbnailUrls(thumbnailAssetIds);
  const { data: toolboxIdsByAssetId = EMPTY_TOOLBOX_IDS } = useDevelopmentItemToolboxIds(pageItems);

  const pagination = useMemo<DevelopmentItemsPaginationProps>(
    () => ({
      hasNextPage: nextPageToken != null,
      itemCount: pageItems.length,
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
      onPageChange: handlePageChange,
      onRowsPerPageChange: handleRowsPerPageChange,
      page,
      pageSize,
      pageTokens: availablePageTokens,
      rowsPerPageOptions: PAGE_SIZE_OPTIONS,
    }),
    [
      availablePageTokens,
      handlePageChange,
      handleRowsPerPageChange,
      nextPageToken,
      page,
      pageItems.length,
      pageSize,
      translate,
      translations.firstPage,
      translations.lastPage,
      translations.nextPage,
      translations.previousPage,
      translations.rowsPerPage,
    ],
  );

  const handleCommitSearch = useCallback(
    (value: string) => {
      setQuery(value.trim());
      resetToFirstPage();
    },
    [resetToFirstPage],
  );
  const handleClearSearch = useCallback(() => {
    setSearchInput('');
    setQuery('');
    resetToFirstPage();
  }, [resetToFirstPage]);
  const handleDismissSearch = useCallback(() => {
    setSearchInput(query);
  }, [query]);
  const searchControl = (
    <DevelopmentItemsScopedSearch
      ariaLabel={translations.search}
      clearLabel={translations.clearSearch}
      onChange={setSearchInput}
      onClear={handleClearSearch}
      onCommit={handleCommitSearch}
      onDismiss={handleDismissSearch}
      placeholder={translations.search}
      value={searchInput}
    />
  );

  const description = tPendingTranslation(
    'These are assets that creators can use in their game when they apply for a game based license.',
    'Description on the IP Inventory tab of the IP family details page',
    translationKey('Description.IpInventory', TranslationNamespace.RightsPortal),
  );

  return (
    <div className='flex flex-col gap-large width-full min-width-0'>
      <p className='text-body-medium content-default margin-none max-width-[640px]'>
        {description}
      </p>
      <DevelopmentItemsToolbar
        assetTypeControl={
          <InventoryFilterDropdown
            ariaLabel={translations.assetType}
            className={ASSET_TYPE_DROPDOWN_CLASS}
            onChange={handleAssetTypeChange}
            options={assetTypeOptions}
            value={assetType}
          />
        }
        searchControl={searchControl}
        viewControl={null}
      />

      {inventoryQuery.isPending && (
        <div className='flex justify-center items-center padding-y-xxlarge'>
          <ProgressCircle ariaLabel={translations.loading} size='Large' variant='Indeterminate' />
        </div>
      )}

      {inventoryQuery.isError && (
        <Alert
          hasCloseAffordance={false}
          onPrimaryAction={handleRefetch}
          primaryActionLabel={translations.retry}
          severity='Error'
          variant='Feedback'>
          <span>
            <strong>{translations.unavailable}</strong>{' '}
            <span>{translations.unavailableDescription}</span>
          </span>
        </Alert>
      )}

      {showsEmptyInventory && (
        <EmptyStateBorder>
          <EmptyState
            title={tPendingTranslation(
              'No assets in this inventory yet',
              'Empty state on the IP Inventory tab of the IP family details page',
              translationKey('Heading.NoIpInventoryAssets', TranslationNamespace.RightsPortal),
            )}
            size='large'
          />
        </EmptyStateBorder>
      )}

      {showsList && (
        <DevelopmentItemsList
          analyticsSurface={IP_INVENTORY_ANALYTICS_SURFACE}
          archivableAssetIds={EMPTY_ARCHIVABLE_ASSET_IDS}
          canConfigureItem={canConfigureItem}
          getAssetTypeLabel={getItemAssetTypeLabel}
          getAssetDetailsUrl={getAssetDetailsUrl}
          getConfigureAssetUrl={getConfigureAssetUrl}
          getItemUrl={getItemUrl}
          items={pageItems}
          labels={listLabels}
          limitsNameWidth
          onArchiveStateChange={noop}
          onSelectItem={handleSelectItem}
          pagination={pagination}
          thumbnailUrls={thumbnailUrls}
          toolboxIdsByAssetId={toolboxIdsByAssetId}
        />
      )}

      {showsNoMatches && (
        <>
          <DevelopmentItemsEmptyState
            actionLabel={query.length > 0 ? translations.clearSearch : undefined}
            description={translations.noItemsDescription}
            onAction={query.length > 0 ? handleClearSearch : undefined}
            title={translations.noItems}
          />
          <DevelopmentItemsPagination {...pagination} />
        </>
      )}
    </div>
  );
};

export default withTranslation(IpFamilyInventory, [
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Controls,
  TranslationNamespace.Creations,
  TranslationNamespace.Table,
  TranslationNamespace.RightsPortal,
]);
