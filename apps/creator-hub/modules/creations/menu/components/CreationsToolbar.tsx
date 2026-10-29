import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SearchSortParameter } from '@rbx/client-universes-api/v1';
import { EventSortBy } from '@rbx/client-virtual-events-api/v1';
import { SortOrder } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import {
  Divider,
  Dropdown,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Toggle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { isAutoPublishPreferencesEnabled } from '@generated/flags/avatarMarketplace';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import { Asset } from '@modules/miscellaneous/common';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { normalizeSingleQueryParam } from '@modules/miscellaneous/hooks/useQueryParams';
import { useCurrentGroup, useGroups } from '@modules/providers/groups/GroupsProvider';
import { AvatarMenuMap } from '../../avatarItem/constants/avatarItemConstants';
import useTaxonomyView from '../../avatarItem/hooks/useTaxonomyView';
import {
  buildTaxonomyActiveTab,
  TAXONOMY_HOST_ASSET,
} from '../../avatarItem/utils/taxonomyRoutingUtils';
import useCreationsFilters from '../../common/hooks/useCreationsFilters';
import useIsCreatorContextResolving from '../../common/hooks/useIsCreatorContextResolving';
import { getSortForAssetType } from '../../common/interfaces/CreationsFilters';
import {
  getValidTimedOptionsTypes,
  ValidTimedOptionsAssetTypes,
  ValidTimedOptionsBundleTypes,
} from '../../unifiedFeeSystem/helper/UnifiedFeeSystemConstants';
import { eventSortTranslationKeys, universeSortTranslationKeys } from '../constants/MenuConstants';
import useEnabledSubmenuItems from '../hooks/useEnabledSubmenuItems';
import creationsMenuManager from '../implementations/CreationsMenuManager';
import type MenuState from '../interfaces/MenuState';
import StudioPublishSettingsModal from './StudioPublishSettingsModal';
import TimedOptionsBulkUpdate from './TimedOptionsBulkUpdate';

export type CreationsToolbarProps = { menuState: MenuState };

const searchSortParameterValues: readonly string[] = Object.values(SearchSortParameter);
const eventSortByValues: readonly string[] = Object.values(EventSortBy);

const isSearchSortParameterValue = (value: string): value is SearchSortParameter =>
  searchSortParameterValues.includes(value);

const isEventSortByValue = (value: string): value is EventSortBy =>
  eventSortByValues.includes(value);

const publishSettingsParamKeys = ['publishSettings'] as const;

const CreationsToolbar: FunctionComponent<React.PropsWithChildren<CreationsToolbarProps>> = ({
  menuState,
}) => {
  const { translate } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { ready: isAutoPublishFlagReady, value: autoPublishEnabled } = useFlag(
    isAutoPublishPreferencesEnabled,
  );
  const { isFetched: isGroupContextFetched } = useGroups();

  const [isTimedOptionsDialogOpen, setIsTimedOptionsDialogOpen] = useState(false);
  const [isPublishSettingsOpen, setIsPublishSettingsOpen] = useState(false);
  const [publishSettingsKey, setPublishSettingsKey] = useState(0);
  const [hasDismissedUrlPublishSettings, setHasDismissedUrlPublishSettings] = useState(false);
  const [timedOptionsTypesLoaded, setTimedOptionsTypesLoaded] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);

  useEffect(() => {
    void getValidTimedOptionsTypes().then(() => {
      setTimedOptionsTypesLoaded(true);
    });
  }, []);

  const {
    sort,
    setSort,
    sortOrder,
    setSortOrder,
    isArchived,
    setIsArchived,
    isAgeRestrictedCollaboration,
    setIsAgeRestrictedCollaboration,
    isPublicOnly,
    setIsPublicOnly,
    isOnMarketplace,
    setIsOnMarketplace,
  } = useCreationsFilters();

  const [{ filterIndex, publishSettings }] = useQueryParams(['filterIndex', 'publishSettings']);
  // useGroups().isFetched only says the groups list arrived, which happens before a deep-linked switch
  // actually applies. Opening on that alone would show the previous creator's preferences and let Save
  // write them as this creator's.
  const isCreatorContextResolving = useIsCreatorContextResolving();
  const [, setViewParams] = useQueryParams(['activeTab', 'filterIndex']);
  const [, setPublishSettingsParam] = useQueryParams(publishSettingsParamKeys);
  const assetType = useMemo(() => {
    const raw = creationsMenuManager.getAssetType(menuState);
    // The Recents option is index 0 of the All tab's folder dropdown and behaves like the former
    // Recents tab (it lists every avatar item type), so resolve it to the taxonomy host asset type to
    // surface the same toolbar controls (Show Archived, settings, sort). Folders (index > 0) keep the
    // All-tab asset type, which intentionally has no Show Archived toggle.
    const isRecentsInAllTab = raw === Asset.AllCatalogAsset && !(Number(filterIndex) > 0);
    return isRecentsInAllTab ? TAXONOMY_HOST_ASSET : raw;
  }, [menuState, filterIndex]);

  // The All tab (folder view) is not in AvatarMenuMap but is still an avatar-item surface, so its
  // settings gear stays available alongside folders.
  const isAvatarItemTab = assetType in AvatarMenuMap || assetType === Asset.AllCatalogAsset;
  const isAvatarItemSettings = isAvatarItemTab && autoPublishEnabled;

  const requestedPublishSettings = normalizeSingleQueryParam(publishSettings);
  // Held until the group context resolves, because the modal keys its preferences fetch on the
  // current group and its 404 branch leaves whatever the previous fetch loaded on screen. Opening
  // first would show the personal creator's values and let Save write them as the group's.
  // Clearing the param is an async router.replace, so it is still set on the render after close.
  const isPublishSettingsRequestedByUrl =
    !!isAvatarItemSettings &&
    isGroupContextFetched &&
    !isCreatorContextResolving &&
    !hasDismissedUrlPublishSettings &&
    (requestedPublishSettings === 'true' || requestedPublishSettings === '1');

  // Tab switching spreads the current query, so an unhonoured param would ride along and pop the
  // modal open on the first avatar item tab the creator visits, long after they followed the link.
  useEffect(() => {
    // Also wait on the flag and on the creator switch: until the flag resolves its value is null, and
    // a switch in flight means the creator is about to change. Either one reads as "not wanted here" and
    // would delete the param before the link could be honoured.
    if (
      !isAutoPublishFlagReady ||
      !isGroupContextFetched ||
      isCreatorContextResolving ||
      requestedPublishSettings === undefined
    ) {
      return;
    }
    if (!isPublishSettingsRequestedByUrl) {
      setPublishSettingsParam({ publishSettings: null }, { skipHistory: true });
    }
  }, [
    isAutoPublishFlagReady,
    isCreatorContextResolving,
    isGroupContextFetched,
    isPublishSettingsRequestedByUrl,
    requestedPublishSettings,
    setPublishSettingsParam,
  ]);

  const handlePublishSettingsClose = useCallback(() => {
    setIsPublishSettingsOpen(false);
    if (isPublishSettingsRequestedByUrl) {
      setHasDismissedUrlPublishSettings(true);
      setPublishSettingsParam({ publishSettings: null }, { skipHistory: true });
    }
  }, [isPublishSettingsRequestedByUrl, setPublishSettingsParam]);

  // Taxonomy is the default view for the Avatar Items tabs it replaces; the URL only records an
  // explicit opt-out back to the legacy item-type view.
  // The toggle tracks the category experience as a whole, not whether the grid happens to be
  // filtering by a category: All Asset Types keeps the chips on screen while filtering by folder, and
  // the switch must still read as on there.
  const { canUseTaxonomy: showTaxonomyToggle, isTaxonomyMode } = useTaxonomyView(assetType);
  const currentGroup = useCurrentGroup();
  const enabledSubmenuItems = useEnabledSubmenuItems(menuState, currentGroup);

  const { isSortable, isArchivable } = useMemo(() => {
    // In the category view `filterIndex` addresses taxonomy sub-categories, not entries in
    // AvatarMenuMap, so resolving it here would look up the wrong option (and hide Show Archived).
    const parsedFilterIndex =
      isTaxonomyMode || filterIndex === undefined || filterIndex === null
        ? undefined
        : Number(filterIndex);
    const isAssetArchivable = creationsMenuManager.isAssetTypeArchivable(
      assetType,
      parsedFilterIndex,
    );
    return {
      isSortable: creationsMenuManager.isAssetTypeSortable(assetType),
      isArchivable:
        isAssetArchivable || creationsMenuManager.isAssetTypeDirectlyArchivable(assetType),
    };
  }, [assetType, filterIndex, isTaxonomyMode]);

  const taxonomyToggleLabel = translate('Label.CategorizeByTaxonomy');

  const handleTaxonomyToggle = useCallback(() => {
    // The view follows activeTab, so switching is just a move between the two namespaces. Replace
    // the current entry rather than pushing: toggling back and forth should not have to be undone
    // one step at a time.
    //
    // Either direction lands on the first tab of the row being switched to, because the two rows
    // list different things and there is no honest mapping between them. Turning the view on uses
    // the keyless taxonomy tab, which resolves to the first L1; turning it off uses the first item
    // type, rather than the asset that happens to host the taxonomy tab.
    // The first tab the user can actually see, not the first in the menu definition: Avatars, Moments
    // and the marketplace types are each gated, so the definition's first entry may not be on screen.
    const firstVisibleAssetType = enabledSubmenuItems[0]?.type;
    const nextActiveTab = isTaxonomyMode
      ? (firstVisibleAssetType ?? assetType)
      : buildTaxonomyActiveTab();
    setViewParams(
      {
        activeTab: nextActiveTab,
        filterIndex: 0,
      },
      { skipHistory: true },
    );
  }, [isTaxonomyMode, assetType, enabledSubmenuItems, setViewParams]);

  const isToolbarHidden = useMemo(
    () =>
      !isSortable &&
      !isArchivable &&
      !showTaxonomyToggle &&
      assetType !== Asset.MyExperiences &&
      assetType !== Asset.SharedExperiences,
    [isSortable, isArchivable, showTaxonomyToggle, assetType],
  );

  const handleSortChange = useCallback(
    (value: string) => {
      if (assetType === Asset.MyExperiences || assetType === Asset.SharedExperiences) {
        if (!isSearchSortParameterValue(value)) {
          return;
        }
        setSort((sorts) => ({
          ...sorts,
          [Asset.Place]: value,
        }));
      } else if (isEventSortByValue(value)) {
        setSort((sorts) => ({
          ...sorts,
          [assetType]: value,
        }));
      }
    },
    [setSort, assetType],
  );

  const handleSortOrderChange = useCallback(() => {
    setSortOrder((prev) => (prev === SortOrder.Asc ? SortOrder.Desc : SortOrder.Asc));
  }, [setSortOrder]);

  const handleTimedOptionsClick = useCallback(() => {
    setIsTimedOptionsDialogOpen(true);
  }, []);

  const handleImpactedFilterChange = useCallback(() => {
    const newValueIsEnabled = !isAgeRestrictedCollaboration;
    unifiedLogger.logClickEvent({
      eventName: CreatorDashboardEventType.ImpactedExperiencesFilterClick,
      parameters: {
        page: 'creations',
        action: newValueIsEnabled ? 'enable' : 'disable',
        assetType: assetType.toString(),
      },
    });
    setIsAgeRestrictedCollaboration((prev) => !prev);
  }, [unifiedLogger, isAgeRestrictedCollaboration, assetType, setIsAgeRestrictedCollaboration]);

  const isSearchSortParameter =
    assetType === Asset.MyExperiences || assetType === Asset.SharedExperiences;
  const sortItems = useMemo(
    () =>
      isSearchSortParameter
        ? Object.values(SearchSortParameter).map((value) => ({
            value,
            labelKey: universeSortTranslationKeys[value],
          }))
        : Object.values(EventSortBy).map((value) => ({
            value,
            labelKey: eventSortTranslationKeys[value],
          })),
    [isSearchSortParameter],
  );
  const sortValue = useMemo(
    () => (isSearchSortParameter ? sort[Asset.Place] : getSortForAssetType(assetType, sort)),
    [isSearchSortParameter, sort, assetType],
  );

  // The bulk update applies to every rentable type the creator has, not just the open tab's.
  const hasTimedOptionsTypes =
    isAvatarItemTab &&
    timedOptionsTypesLoaded &&
    (ValidTimedOptionsAssetTypes.length > 0 || ValidTimedOptionsBundleTypes.length > 0);

  if (isToolbarHidden) {
    return null;
  }

  const shouldShowFilters =
    assetType === Asset.MyExperiences ||
    assetType === Asset.SharedExperiences ||
    isArchivable ||
    showTaxonomyToggle ||
    assetType === Asset.MeshPart;

  const shouldShowAgeRestrictedCollaborationFilter =
    assetType === Asset.MyExperiences || assetType === Asset.SharedExperiences;

  const shouldShowOnCreatorStoreToggle = assetType === Asset.Decal || assetType === Asset.MeshPart;

  const shouldShowSettingsMenu = !!isAvatarItemSettings || hasTimedOptionsTypes;

  const isShowingExperienceFilters =
    !shouldShowSettingsMenu &&
    !!(
      assetType === Asset.MyExperiences ||
      shouldShowAgeRestrictedCollaborationFilter ||
      (isArchivable && assetType)
    );

  return (
    <div className='flex flex-row justify-start items-center gap-large [flex-wrap:wrap] padding-left-medium max-large:[flex-grow:1] max-large:justify-between'>
      {shouldShowFilters && (
        <div className='flex flex-row items-center gap-medium'>
          {isShowingExperienceFilters && (
            <span className='text-body-large margin-right-[16px]'>
              {translate('Label.ShowPrefix')}
            </span>
          )}
          {assetType === Asset.MyExperiences && (
            <Toggle
              size='Large'
              placement='Start'
              label={translate('Label.Public')}
              isChecked={isPublicOnly}
              onCheckedChange={() => setIsPublicOnly((prev) => !prev)}
            />
          )}
          {shouldShowAgeRestrictedCollaborationFilter && (
            <Toggle
              size='Large'
              placement='Start'
              label={translate('Label.Impacted')}
              isChecked={isAgeRestrictedCollaboration}
              onCheckedChange={handleImpactedFilterChange}
            />
          )}
          {isArchivable && assetType && (
            <Toggle
              size='Large'
              placement='Start'
              label={
                isAvatarItemSettings
                  ? translate('Action.ShowArchived')
                  : translate('Label.Archived')
              }
              isChecked={isArchived}
              onCheckedChange={() => setIsArchived((prev) => !prev)}
            />
          )}
          {showTaxonomyToggle && (
            <Toggle
              size='Large'
              placement='Start'
              label={taxonomyToggleLabel}
              isChecked={isTaxonomyMode}
              onCheckedChange={handleTaxonomyToggle}
            />
          )}
          {shouldShowSettingsMenu && (
            <>
              <span className='flex [height:20px] margin-x-[12px]'>
                <Divider orientation='vertical' />
              </span>
              <Popover open={isSettingsMenuOpen} onOpenChange={setIsSettingsMenuOpen}>
                <PopoverTrigger asChild>
                  <IconButton
                    as='button'
                    icon='icon-filled-gear'
                    size='Medium'
                    variant='Utility'
                    isCircular
                    ariaLabel={translate('Label.Settings')}
                  />
                </PopoverTrigger>
                <PopoverContent side='bottom' align='end' ariaLabel={translate('Label.Settings')}>
                  <Menu size='Medium'>
                    <MenuSection>
                      {hasTimedOptionsTypes && (
                        <MenuItem
                          value='timed-options'
                          title={translate('Action.TimedOptions')}
                          onSelect={() => {
                            setIsSettingsMenuOpen(false);
                            handleTimedOptionsClick();
                          }}
                        />
                      )}
                      {isAvatarItemSettings && (
                        <MenuItem
                          value='publish-settings'
                          title={translate('Action.StudioPublishSettings')}
                          onSelect={() => {
                            setIsSettingsMenuOpen(false);
                            setPublishSettingsKey((prev) => prev + 1);
                            setIsPublishSettingsOpen(true);
                          }}
                        />
                      )}
                    </MenuSection>
                  </Menu>
                </PopoverContent>
              </Popover>
            </>
          )}
          {shouldShowOnCreatorStoreToggle && (
            <Toggle
              size='Large'
              placement='Start'
              label={translate('Label.OnCreatorStore')}
              isChecked={isOnMarketplace}
              onCheckedChange={() => setIsOnMarketplace((prev) => !prev)}
            />
          )}
        </div>
      )}
      {isSortable && (
        <div className='flex flex-row items-center gap-xsmall [flex-wrap:nowrap]'>
          <Dropdown
            size='Medium'
            ariaLabel={translate('Label.SortBy')}
            placeholder={translate('Label.SortBy')}
            value={sortValue}
            onValueChange={handleSortChange}>
            <Menu>
              {sortItems.map((sortItem) => (
                <MenuItem
                  key={sortItem.value}
                  value={sortItem.value}
                  title={translate('Label.SortByOption', {
                    sortOption: translate(sortItem.labelKey),
                  })}
                />
              ))}
            </Menu>
          </Dropdown>
          <IconButton
            as='button'
            size='Medium'
            variant='Utility'
            icon={
              sortOrder === SortOrder.Asc
                ? 'icon-regular-arrow-wide-up'
                : 'icon-regular-arrow-wide-down'
            }
            ariaLabel={translate('Heading.SortOrder')}
            onClick={handleSortOrderChange}
          />
        </div>
      )}
      <TimedOptionsBulkUpdate
        open={isTimedOptionsDialogOpen}
        onClose={() => setIsTimedOptionsDialogOpen(false)}
      />
      <StudioPublishSettingsModal
        key={publishSettingsKey}
        open={isPublishSettingsOpen || isPublishSettingsRequestedByUrl}
        onClose={handlePublishSettingsClose}
      />
    </div>
  );
};

export default CreationsToolbar;
