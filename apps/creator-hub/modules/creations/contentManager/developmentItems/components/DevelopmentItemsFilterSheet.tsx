import type { FunctionComponent } from 'react';
import { useCallback, useRef } from 'react';
import { Button, Radio, RadioGroup, SheetTrigger } from '@rbx/foundation-ui';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import {
  FilterSheet,
  FilterSheetRoot,
} from '@modules/monetization-shared/filter-sheet/FilterSheet';
import {
  DevelopmentItemsAssetTypeFilter,
  isDevelopmentItemArchivedViewAvailable,
  isDevelopmentItemsAllAssetTypes,
  isDevelopmentItemsAssetType,
  isDevelopmentItemsSourceSelection,
  type DevelopmentItemsSourceSelection,
} from '../developmentItemsInventoryUtils';
import type { InventoryFilterOption } from './InventoryFilterDropdown';

const isLegacyArchivedViewAvailable = (assetTypes: readonly CreatorInventoryAssetType[]) =>
  isDevelopmentItemArchivedViewAvailable(assetTypes.length === 1 ? assetTypes[0] : undefined);

export type DevelopmentItemsSheetFilters = {
  assetTypes: readonly CreatorInventoryAssetType[];
  showArchived: boolean;
  source: DevelopmentItemsSourceSelection;
};

export type DevelopmentItemsFilterSheetProps = {
  /** When set and above zero, the trigger is emphasized and shows the count. */
  activeFilterCount?: number;
  applyLabel: string;
  assetTypeLabel?: string;
  /** Omitted when the asset type is picked outside the sheet; draft asset types then stay as given. */
  assetTypeOptions?: readonly InventoryFilterOption[];
  archiveFilter?: {
    activeLabel: string;
    archivedLabel: string;
    sectionLabel: string;
  };
  closeLabel: string;
  defaultFilters: DevelopmentItemsSheetFilters;
  filters: DevelopmentItemsSheetFilters;
  /** Defaults to the legacy archived view, which lists one archivable asset type at a time. */
  isArchivedViewAvailable?: (assetTypes: readonly CreatorInventoryAssetType[]) => boolean;
  /** Lists only the asset types that can be archived while Archived is selected. */
  narrowsArchivedAssetTypes?: boolean;
  onFiltersChange: (filters: DevelopmentItemsSheetFilters) => void;
  onOpen?: () => void;
  resetLabel: string;
  showSourceFilter?: boolean;
  sourceLabel: string;
  sourceOptions: readonly InventoryFilterOption[];
  title: string;
  triggerLabel: string;
};

const DevelopmentItemsFilterSheet: FunctionComponent<DevelopmentItemsFilterSheetProps> = ({
  activeFilterCount = 0,
  applyLabel,
  assetTypeLabel,
  assetTypeOptions,
  archiveFilter,
  closeLabel,
  defaultFilters,
  filters,
  isArchivedViewAvailable = isLegacyArchivedViewAvailable,
  narrowsArchivedAssetTypes = false,
  onFiltersChange,
  onOpen,
  resetLabel,
  showSourceFilter = true,
  sourceLabel,
  sourceOptions,
  title,
  triggerLabel,
}) => {
  const isOpenRef = useRef(false);
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open && !isOpenRef.current) {
        onOpen?.();
      }
      isOpenRef.current = open;
    },
    [onOpen],
  );
  const hasActiveFilters = activeFilterCount > 0;
  const activeFilterCountLabel = `(${activeFilterCount})`;

  return (
    <FilterSheetRoot onOpenChange={handleOpenChange}>
      <SheetTrigger>
        <Button
          as='button'
          aria-label={hasActiveFilters ? `${triggerLabel} ${activeFilterCountLabel}` : triggerLabel}
          icon='icon-regular-three-bars-horizontal-narrowing'
          size='Medium'
          variant={hasActiveFilters ? 'SoftEmphasis' : 'Standard'}>
          {hasActiveFilters ? (
            <>
              {/* Narrow toolbars hide this label and keep the icon and count. */}
              <span data-filter-trigger-label>{triggerLabel} </span>
              <span>{activeFilterCountLabel}</span>
            </>
          ) : (
            triggerLabel
          )}
        </Button>
      </SheetTrigger>
      <FilterSheet
        applyLabel={applyLabel}
        closeLabel={closeLabel}
        defaultFilters={defaultFilters}
        filters={filters}
        resetLabel={resetLabel}
        setFilters={onFiltersChange}
        title={title}>
        {({ draftFilters, setDraftFilters }) => {
          const showArchiveFilter =
            archiveFilter != null && isArchivedViewAvailable(draftFilters.assetTypes);
          const visibleAssetTypeOptions =
            narrowsArchivedAssetTypes && draftFilters.showArchived
              ? assetTypeOptions?.filter(
                  (option) =>
                    isDevelopmentItemsAllAssetTypes(option.value) ||
                    (isDevelopmentItemsAssetType(option.value, true) &&
                      isDevelopmentItemArchivedViewAvailable(option.value)),
                )
              : assetTypeOptions;

          return (
            <div className='flex flex-col gap-xxlarge'>
              {visibleAssetTypeOptions != null && (
                <fieldset className='flex flex-col gap-medium margin-none padding-none stroke-none'>
                  <legend className='content-emphasis padding-none text-label-large'>
                    {assetTypeLabel}
                  </legend>
                  <div className='padding-top-medium'>
                    <RadioGroup
                      aria-label={assetTypeLabel}
                      onValueChange={(value) => {
                        const nextAssetTypes = isDevelopmentItemsAssetType(value, true)
                          ? [value]
                          : [];
                        setDraftFilters((previousFilters) => ({
                          ...previousFilters,
                          assetTypes: nextAssetTypes,
                          showArchived:
                            previousFilters.showArchived && isArchivedViewAvailable(nextAssetTypes),
                        }));
                      }}
                      size='Medium'
                      value={draftFilters.assetTypes[0] ?? DevelopmentItemsAssetTypeFilter.All}>
                      {visibleAssetTypeOptions.map((option) => (
                        <Radio key={option.value} label={option.label} value={option.value} />
                      ))}
                    </RadioGroup>
                  </div>
                </fieldset>
              )}
              {showSourceFilter && !draftFilters.showArchived && (
                <fieldset className='flex flex-col gap-medium margin-none padding-none stroke-none'>
                  <legend className='content-emphasis padding-none text-label-large'>
                    {sourceLabel}
                  </legend>
                  <div className='padding-top-medium'>
                    <RadioGroup
                      aria-label={sourceLabel}
                      onValueChange={(value) => {
                        if (!isDevelopmentItemsSourceSelection(value)) {
                          return;
                        }
                        setDraftFilters((previousFilters) => ({
                          ...previousFilters,
                          source: value,
                        }));
                      }}
                      size='Medium'
                      value={draftFilters.source}>
                      {sourceOptions.map((option) => (
                        <Radio key={option.value} label={option.label} value={option.value} />
                      ))}
                    </RadioGroup>
                  </div>
                </fieldset>
              )}
              {showArchiveFilter && (
                <fieldset className='flex flex-col gap-medium margin-none padding-none stroke-none'>
                  <legend className='content-emphasis padding-none text-label-large'>
                    {archiveFilter.sectionLabel}
                  </legend>
                  <div className='padding-top-medium'>
                    <RadioGroup
                      aria-label={archiveFilter.sectionLabel}
                      onValueChange={(value) => {
                        setDraftFilters((previousFilters) => {
                          const showArchived = value === 'Archived';
                          return {
                            ...previousFilters,
                            assetTypes:
                              narrowsArchivedAssetTypes && showArchived
                                ? previousFilters.assetTypes.filter(
                                    isDevelopmentItemArchivedViewAvailable,
                                  )
                                : previousFilters.assetTypes,
                            showArchived,
                          };
                        });
                      }}
                      size='Medium'
                      value={draftFilters.showArchived ? 'Archived' : 'Active'}>
                      <Radio label={archiveFilter.activeLabel} value='Active' />
                      <Radio label={archiveFilter.archivedLabel} value='Archived' />
                    </RadioGroup>
                  </div>
                </fieldset>
              )}
            </div>
          );
        }}
      </FilterSheet>
    </FilterSheetRoot>
  );
};

export default DevelopmentItemsFilterSheet;
