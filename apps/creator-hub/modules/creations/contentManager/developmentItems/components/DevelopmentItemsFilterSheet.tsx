import type { FunctionComponent } from 'react';
import { useCallback, useRef } from 'react';
import { Button, Checkbox, Radio, RadioGroup, SheetTrigger } from '@rbx/foundation-ui';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import {
  FilterSheet,
  FilterSheetRoot,
} from '@modules/monetization-shared/filter-sheet/FilterSheet';
import {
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

  return (
    <FilterSheetRoot onOpenChange={handleOpenChange}>
      <SheetTrigger>
        <Button
          as='button'
          aria-label={triggerLabel}
          icon='icon-regular-three-bars-horizontal-narrowing'
          size='Medium'
          variant='Standard'>
          {triggerLabel}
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
                  <div className='flex flex-col gap-small padding-top-medium'>
                    {visibleAssetTypeOptions.map((option) => {
                      const isAll = isDevelopmentItemsAllAssetTypes(option.value);
                      if (isAll) {
                        return (
                          <Checkbox
                            isChecked={draftFilters.assetTypes.length === 0}
                            key={option.value}
                            label={option.label}
                            onCheckedChange={() => {
                              setDraftFilters((previousFilters) => ({
                                ...previousFilters,
                                assetTypes: [],
                                showArchived:
                                  previousFilters.showArchived && isArchivedViewAvailable([]),
                              }));
                            }}
                            placement='Start'
                            size='Medium'
                          />
                        );
                      }

                      const optionAssetType = isDevelopmentItemsAssetType(option.value, true)
                        ? option.value
                        : undefined;
                      if (optionAssetType == null) {
                        return null;
                      }

                      return (
                        <Checkbox
                          isChecked={draftFilters.assetTypes.includes(optionAssetType)}
                          key={option.value}
                          label={option.label}
                          onCheckedChange={(checked) => {
                            setDraftFilters((previousFilters) => {
                              const nextAssetTypes =
                                checked === true
                                  ? [...new Set([...previousFilters.assetTypes, optionAssetType])]
                                  : previousFilters.assetTypes.filter(
                                      (assetType) => assetType !== optionAssetType,
                                    );
                              return {
                                ...previousFilters,
                                assetTypes: nextAssetTypes,
                                showArchived:
                                  previousFilters.showArchived &&
                                  isArchivedViewAvailable(nextAssetTypes),
                              };
                            });
                          }}
                          placement='Start'
                          size='Medium'
                        />
                      );
                    })}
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
