import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { PagingParameters, SortOrder } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { enableTimedOptionsSunsetBanner } from '@generated/flags/avatarMarketplace';
import AssetCreationEntryway from '@modules/asset-creation/components/AssetCreationEntryway';
import { isCreateAssetAvailable } from '@modules/asset-creation/constants/AssetTypeConstants';
import { useAuthentication } from '@modules/authentication/providers';
import itemconfigurationClient, {
  type GetFoldersResponse,
} from '@modules/clients/itemconfiguration';
import { Asset } from '@modules/miscellaneous/common';
import Look from '@modules/miscellaneous/common/enums/Look';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import {
  getFoldersQueryKey,
  useGetFolders,
} from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import CreationsGridEmptyState from '../../common/components/CreationsGridEmptyState/CreationsGridEmptyState';
import ItemCardContainer from '../../common/containers/ItemCardContainer';
import ItemGridContainer from '../../common/containers/ItemGridContainer';
import useCreationsFilters from '../../common/hooks/useCreationsFilters';
import type CreationData from '../../common/interfaces/CreationData';
import type { AssetSorts } from '../../common/interfaces/CreationsFilters';
import useCreationsGridContainerStyles from '../../home/containers/CreationsGridContainer.styles';
import TimedOptionsSunsetBanner from '../../unifiedFeeSystem/components/TimedOptionsSunsetBanner';
import {
  getValidTimedOptionsTypes,
  getValidWearTimeTypes,
} from '../../unifiedFeeSystem/helper/UnifiedFeeSystemConstants';
import AvatarItemsFolderDropdown from '../components/AvatarItemsFolderDropdown';
import CreateFolderButton from '../components/CreateFolderButton';
import FolderActionsMenu from '../components/FolderActionsMenu';
import FolderEmptyState from '../components/FolderEmptyState';
import TaxonomyCategorySelector from '../components/TaxonomyCategorySelector';
import type { AvatarItemDropdown } from '../constants/avatarItemConstants';
import useTaxonomySelection from '../hooks/useTaxonomySelection';
import useTaxonomyView from '../hooks/useTaxonomyView';
import { isValidIndex } from '../utils/avatarMenuMapUtils';
import { mapAssetTypeIdToAsset } from '../utils/loadAvatarItemsUtils';
import {
  loadCreationsByCreator,
  loadCreationsByFolder,
  mapFoldersResponseToDropdownOptions,
  loadLooksByCreator,
  loadLooksByGroup,
} from '../utils/loadAvatarItemsUtils';
import { taxonomyOptionLabel, taxonomyOptionValue } from '../utils/taxonomyCategoriesUtils';

const AVATAR_LOOKS_GRID_SELECTION: AvatarItemDropdown = {
  lookType: Look.Avatar,
  nameKey: 'Label.Avatars',
};

const LOADING_GRID_SELECTION: AvatarItemDropdown = { nameKey: 'Label.Loading' };

export interface AvatarItemsGridPagingParameters extends PagingParameters {
  avatarItem: AvatarItemDropdown;
  groupId?: number;
  isActive?: boolean;
  isArchived?: boolean;
  sort: AssetSorts;
  sortOrder: SortOrder;
  isClickable: boolean;
  fromUtc?: Date;
}

export interface AvatarItemsGridContainerProps {
  assetType: Asset;
  groupId?: number;
}

const AvatarItemsGridContainer: FunctionComponent<
  React.PropsWithChildren<AvatarItemsGridContainerProps>
> = ({ assetType, groupId }) => {
  const {
    classes: { gridContainer, createButtonContainer, folderActionContainer },
  } = useCreationsGridContainerStyles();
  const { sort, sortOrder, isArchived, isPublicOnly } = useCreationsFilters();
  const { translate } = useTranslation();
  const { value: isTimedOptionsSunsetBannerEnabled } = useFlag(enableTimedOptionsSunsetBanner);
  const { user } = useAuthentication();
  const [{ filterIndex }, setFilterIndexParams] = useQueryParams(['filterIndex']);
  const [, setTaxonomyTabParams] = useQueryParams(['activeTab', 'filterIndex']);
  const [lastLoad, setLastLoad] = useState<{ params: unknown; hasItems: boolean }>(() => ({
    params: undefined,
    hasItems: false,
  }));
  const [fromUtc] = useState<Date | undefined>(() => new Date());
  const queryClient = useQueryClient();
  // Used to trigger a refresh of the grid when folder contents are updated
  const [lastModified, setLastModified] = useState<number>(() => Date.now());
  const parsedIndex = parseInt(filterIndex?.toString() ?? '', 10);

  // All Asset Types is folder-backed, so its folders are fetched dynamically.
  const isAssetAll = assetType === Asset.AllCatalogAsset;

  const { data: foldersResponse, isPending: areFoldersPending } = useGetFolders(
    itemconfigurationClient,
    groupId,
    isAssetAll,
  );
  const folderDropdownOptions = useMemo(
    () => (areFoldersPending ? [] : mapFoldersResponseToDropdownOptions(foldersResponse)),
    [areFoldersPending, foldersResponse],
  );

  // Outside All Asset Types and Avatars the grid lists a category: `activeTab=AvatarItems-{key}`
  // selects the L1 and `filterIndex` its sub-category, so both are shareable through the URL.
  const { isAvatarLooksView } = useTaxonomyView();
  const isCategoryView = !isAssetAll && !isAvatarLooksView;
  const {
    activeL1Node,
    l2Options,
    filterIndex: taxonomyFilterIndex,
    selection: effectiveTaxonomySelection,
    isLoading: isTaxonomyLoading,
    isError: isTaxonomyError,
    refetch: refetchTaxonomy,
  } = useTaxonomySelection(true);
  // A category view cannot resolve what to list without the tree; the chip row stays usable for
  // the views that do not need it.
  const hasTaxonomyLoadFailed = isCategoryView && isTaxonomyError;
  // Until a category (or the folder list) resolves there is nothing meaningful to query: the asset
  // type is only the Avatar Items host tab.
  const isAwaitingSelection =
    (isCategoryView && !effectiveTaxonomySelection) || (isAssetAll && areFoldersPending);
  // A category backed by exactly one asset type keeps that type's upload / create-asset entry
  // point (e.g. Backgrounds, the classic 2D categories).
  const taxonomyCreateAssetType = useMemo(() => {
    const assetTypeIds = effectiveTaxonomySelection?.taxonomyAssetTypeIds ?? [];
    return assetTypeIds.length === 1 ? mapAssetTypeIdToAsset(assetTypeIds[0]) : undefined;
  }, [effectiveTaxonomySelection]);

  const selectedFolderIndex = isValidIndex(parsedIndex, folderDropdownOptions) ? parsedIndex : 0;
  const selectedFolderOption = folderDropdownOptions[selectedFolderIndex] ?? LOADING_GRID_SELECTION;
  useEffect(() => {
    // NOTE (dlevine, 11/03/2022): We need to keep a set date when querying upcoming/past events, so set it once on container load
    void getValidWearTimeTypes();
    void getValidTimedOptionsTypes();
  }, []);

  const handleSelectL2 = useCallback(
    (option: AvatarItemDropdown) => {
      const selectedIndex = l2Options.findIndex(
        (candidate) => taxonomyOptionValue(candidate) === taxonomyOptionValue(option),
      );
      if (selectedIndex >= 0) {
        setFilterIndexParams({ filterIndex: selectedIndex });
      }
    },
    [l2Options, setFilterIndexParams],
  );

  const pagingParameters = useMemo(() => {
    return {
      avatarItem: isAvatarLooksView
        ? AVATAR_LOOKS_GRID_SELECTION
        : isAssetAll
          ? selectedFolderOption
          : (effectiveTaxonomySelection ?? LOADING_GRID_SELECTION),
      groupId,
      isArchived,
      isActive: isPublicOnly ? true : undefined,
      sort,
      sortOrder,
      isClickable: true,
      fromUtc,
      lastModified,
    };
  }, [
    selectedFolderOption,
    isAssetAll,
    isAvatarLooksView,
    effectiveTaxonomySelection,
    groupId,
    isArchived,
    isPublicOnly,
    sort,
    sortOrder,
    fromUtc,
    lastModified,
  ]);

  // Tied to the query it came from rather than tracked separately, so changing category invalidates
  // it by construction. Otherwise the previous result briefly describes the new query and the create
  // button and the empty state render at the same time.
  const hasData = lastLoad.params === pagingParameters && lastLoad.hasItems;

  // A category's create/upload entry point follows its single asset type; categories that span
  // several asset types, and the folder and looks views, have no single entry point.
  const createButton = useMemo(() => {
    if (taxonomyCreateAssetType === undefined || !isCreateAssetAvailable(taxonomyCreateAssetType)) {
      return undefined;
    }
    if (!hasData) {
      return <CreationsGridEmptyState assetType={taxonomyCreateAssetType} />;
    }
    return (
      <AssetCreationEntryway assetType={taxonomyCreateAssetType} containerHasData={() => hasData} />
    );
  }, [hasData, taxonomyCreateAssetType]);

  // Names the thing the grid actually tried to load. Folder names are the creator's own and shown
  // as typed; category names are canonical and localized like the chips.
  const { avatarItem } = pagingParameters;
  const loadErrorItemLabel = avatarItem.isFolder
    ? avatarItem.nameKey
    : taxonomyOptionLabel(avatarItem, translate);

  const errorContent = useMemo(() => {
    if (isAssetAll) {
      return <CreationsGridEmptyState assetType={Asset.AllCatalogAsset} />;
    }
    if (isAvatarLooksView) {
      return <CreationsGridEmptyState assetType={Asset.AvatarLooks} lookType={Look.Avatar} />;
    }
    // Looks are overlaid into the taxonomy sub-selector and have their own empty state.
    const selectedLookType = effectiveTaxonomySelection?.lookType;
    if (selectedLookType !== undefined) {
      return <CreationsGridEmptyState assetType={assetType} lookType={selectedLookType} />;
    }
    // `createButton` already renders the category-specific empty state when one exists; fall back
    // to the generic avatar-items empty state for multi-type categories.
    return createButton ?? <CreationsGridEmptyState assetType={assetType} />;
  }, [createButton, isAssetAll, isAvatarLooksView, assetType, effectiveTaxonomySelection]);

  const onLoad = useCallback(
    (data: CreationData[]) => {
      setLastLoad({ params: pagingParameters, hasItems: data.length > 0 });
    },
    [pagingParameters],
  );

  useEffect(() => {
    // Pin the sub-category the grid actually resolved to, so a missing or out-of-range filterIndex
    // becomes a concrete, shareable URL instead of an implicit default. Safe to do here because the
    // view follows activeTab, so nothing else is writing these params concurrently.
    if (!isCategoryView || l2Options.length === 0) {
      return;
    }
    if (Number(filterIndex) !== taxonomyFilterIndex) {
      setTaxonomyTabParams({ filterIndex: taxonomyFilterIndex }, { skipHistory: true });
    }
  }, [isCategoryView, l2Options.length, filterIndex, taxonomyFilterIndex, setTaxonomyTabParams]);

  const handleFolderDeleted = useCallback(async () => {
    if (isAssetAll) {
      // Index 0 is Recents.
      setFilterIndexParams({ filterIndex: 0 });
      await queryClient.invalidateQueries({ queryKey: getFoldersQueryKey(groupId) });
    }
  }, [isAssetAll, groupId, queryClient, setFilterIndexParams]);

  const handleFolderCreated = useCallback(
    async (newFolderId: string) => {
      if (isAssetAll && newFolderId) {
        await queryClient.invalidateQueries({ queryKey: getFoldersQueryKey(groupId) });
        const folders = mapFoldersResponseToDropdownOptions(
          queryClient.getQueryData<GetFoldersResponse>(getFoldersQueryKey(groupId)),
        );
        const newIndex = folders.findIndex((folder) => folder.folderId === newFolderId);
        if (newIndex >= 0) {
          setFilterIndexParams({ filterIndex: newIndex });
        }
      }
    },
    [isAssetAll, groupId, queryClient, setFilterIndexParams],
  );

  const handleFolderContentsUpdated = useCallback(() => {
    setLastModified(Date.now());
  }, []);

  const selectedFolderId = selectedFolderOption.folderId;
  const emptyContent = useMemo(() => {
    if (isAssetAll && selectedFolderId) {
      return (
        <FolderEmptyState
          selectedFolderId={selectedFolderId}
          onFolderContentsUpdated={handleFolderContentsUpdated}
        />
      );
    }
    return errorContent;
  }, [isAssetAll, selectedFolderId, handleFolderContentsUpdated, errorContent]);

  const handleFolderUpdated = useCallback(
    async (updatedFolderId: string) => {
      // The selection is derived from the folder list, so refetching it picks up the new name.
      if (isAssetAll && updatedFolderId) {
        await queryClient.invalidateQueries({ queryKey: getFoldersQueryKey(groupId) });
      }
    },
    [isAssetAll, groupId, queryClient],
  );

  const handleSelectFolder = useCallback(
    (newFolderOption: AvatarItemDropdown) => {
      const folderIndex = folderDropdownOptions.findIndex(
        (option) => option.folderId === newFolderOption.folderId,
      );
      setFilterIndexParams({ filterIndex: Math.max(folderIndex, 0) });
    },
    [setFilterIndexParams, folderDropdownOptions],
  );

  const loadCreations = useMemo(() => {
    if (isAssetAll) {
      // The folder dropdown's first option is Recents, which lists the creator's items across every
      // type rather than a folder's contents.
      return (creationsParameters: AvatarItemsGridPagingParameters) =>
        creationsParameters.avatarItem.isRecents
          ? loadCreationsByCreator(creationsParameters, user?.id ?? 0)
          : loadCreationsByFolder(creationsParameters, user?.id ?? 0);
    }
    return (creationsParameters: AvatarItemsGridPagingParameters) => {
      if (creationsParameters.avatarItem.lookType !== undefined) {
        if (groupId !== undefined) {
          return loadLooksByGroup(groupId, creationsParameters);
        }
        return loadLooksByCreator(user?.id ?? 0, creationsParameters);
      }
      return loadCreationsByCreator(creationsParameters, user?.id ?? 0);
    };
  }, [isAssetAll, user?.id, groupId]);

  return (
    <>
      {isTimedOptionsSunsetBannerEnabled && <TimedOptionsSunsetBanner />}
      {!isAvatarLooksView && (
        <div className={`${gridContainer} width-full flex items-center justify-start`}>
          <div className={folderActionContainer}>
            {isCategoryView ? (
              <TaxonomyCategorySelector
                l2Options={l2Options}
                categoryName={activeL1Node?.name}
                selectedOptionValue={
                  effectiveTaxonomySelection === undefined
                    ? undefined
                    : taxonomyOptionValue(effectiveTaxonomySelection)
                }
                onSelectL2={handleSelectL2}
                isLoading={isTaxonomyLoading}
              />
            ) : (
              <AvatarItemsFolderDropdown
                dropdownOptions={folderDropdownOptions}
                selectedIndex={selectedFolderIndex}
                onMenuStateChange={handleSelectFolder}
              />
            )}
          </div>
          {isAssetAll && (
            <div className={folderActionContainer}>
              <div className='flex justify-end'>
                {selectedFolderOption.folderId ? (
                  // Inside a folder: rename / add / delete collapse into one folder-level gear menu.
                  <FolderActionsMenu
                    selectedFolderId={selectedFolderOption.folderId}
                    selectedFolderName={
                      selectedFolderOption.isFolder ? selectedFolderOption.nameKey : ''
                    }
                    onFolderUpdated={handleFolderUpdated}
                    onFolderContentsUpdated={handleFolderContentsUpdated}
                    onFolderDeleted={handleFolderDeleted}
                  />
                ) : (
                  <CreateFolderButton
                    selectedFolderId=''
                    selectedFolderName={undefined}
                    onFolderCreated={handleFolderCreated}
                    onFolderUpdated={handleFolderUpdated}
                    onFolderContentsUpdated={handleFolderContentsUpdated}
                    groupId={groupId}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <div className={`${gridContainer} width-full flex flex-col`}>
        {hasData && createButton && <div className={createButtonContainer}>{createButton}</div>}
        {hasTaxonomyLoadFailed ? (
          <LoadError onReload={refetchTaxonomy} />
        ) : isAwaitingSelection ? (
          <div className='flex justify-center'>
            <ProgressCircle
              variant='Indeterminate'
              size='Medium'
              ariaLabel={translate('Label.Loading')}
            />
          </div>
        ) : (
          <ItemGridContainer
            pagingParameters={pagingParameters}
            loadItems={loadCreations}
            getItemKey={(item) => item.assetId ?? item.bundleId ?? item.lookId ?? 0}
            GridItemComponent={ItemCardContainer}
            errorMessage={translate('Message.LoadItemsError', { itemType: loadErrorItemLabel })}
            emptyMessage={emptyContent}
            onLoad={onLoad}
          />
        )}
      </div>
    </>
  );
};

export default AvatarItemsGridContainer;
