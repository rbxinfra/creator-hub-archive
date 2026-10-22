import { useCallback, useEffect, useMemo, useRef, useState, type FunctionComponent } from 'react';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import { MultiSelect } from '@modules/monetization-shared/foundation-multiselect';
import {
  DevelopmentItemsAssetTypeFilter,
  isDevelopmentItemsAssetType,
} from '../developmentItemsInventoryUtils';
import type { InventoryFilterOption } from './InventoryFilterDropdown';

const ALL_ASSET_TYPES_VALUE: string = DevelopmentItemsAssetTypeFilter.All;

/** Batches quick toggles into one inventory request without making a single pick feel slow. */
export const ASSET_TYPE_CHANGE_DELAY_MS = 400;

export type DevelopmentItemsAssetTypeDropdownProps = {
  ariaLabel: string;
  assetTypeOptions: readonly InventoryFilterOption[];
  formatSelectedCount: (count: number) => string;
  onAssetTypesChange: (assetTypes: readonly CreatorInventoryAssetType[]) => void;
  placeholder: string;
  selectedAssetTypes: readonly CreatorInventoryAssetType[];
};

/** Applies the selection once toggling pauses, or right away when the menu closes. */
const DevelopmentItemsAssetTypeDropdown: FunctionComponent<
  DevelopmentItemsAssetTypeDropdownProps
> = ({
  ariaLabel,
  assetTypeOptions,
  formatSelectedCount,
  onAssetTypesChange,
  placeholder,
  selectedAssetTypes,
}) => {
  const selectableOptions = useMemo(
    () =>
      assetTypeOptions.filter(
        (option) =>
          option.value !== ALL_ASSET_TYPES_VALUE && isDevelopmentItemsAssetType(option.value, true),
      ),
    [assetTypeOptions],
  );
  const labelsByValue = useMemo(
    () => new Map(selectableOptions.map((option) => [option.value, option.label])),
    [selectableOptions],
  );
  const [pendingAssetTypes, setPendingAssetTypes] =
    useState<readonly CreatorInventoryAssetType[]>();
  const pendingAssetTypesRef = useRef<readonly CreatorInventoryAssetType[]>(undefined);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onAssetTypesChangeRef = useRef(onAssetTypesChange);
  const selectedKey = selectedAssetTypes.join(',');
  const selectedKeyRef = useRef(selectedKey);

  useEffect(() => {
    onAssetTypesChangeRef.current = onAssetTypesChange;
  }, [onAssetTypesChange]);

  // The pending selection stays visible until the applied one arrives, so checkmarks do not flash
  // back while the URL updates. A newer pending selection is kept until it is applied too.
  useEffect(() => {
    selectedKeyRef.current = selectedKey;
    if (timeoutRef.current == null) {
      setPendingAssetTypes(undefined);
    }
  }, [selectedKey]);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const applyPendingAssetTypes = useCallback(() => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = undefined;
    const next = pendingAssetTypesRef.current;
    pendingAssetTypesRef.current = undefined;
    if (next != null && next.join(',') !== selectedKeyRef.current) {
      onAssetTypesChangeRef.current(next);
    }
  }, []);

  const handleValueChange = useCallback(
    (values: string[]) => {
      const next = values.filter((value): value is CreatorInventoryAssetType =>
        isDevelopmentItemsAssetType(value, true),
      );
      pendingAssetTypesRef.current = next;
      setPendingAssetTypes(next);
      clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(applyPendingAssetTypes, ASSET_TYPE_CHANGE_DELAY_MS);
    },
    [applyPendingAssetTypes],
  );

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        applyPendingAssetTypes();
      }
    },
    [applyPendingAssetTypes],
  );

  const formatValue = useCallback(
    (values: string[]) =>
      values.length === 1
        ? (labelsByValue.get(values[0]) ?? values[0])
        : formatSelectedCount(values.length),
    [formatSelectedCount, labelsByValue],
  );
  const value = useMemo(
    () => [...(pendingAssetTypes ?? selectedAssetTypes)],
    [pendingAssetTypes, selectedAssetTypes],
  );

  return (
    <MultiSelect
      ariaLabel={ariaLabel}
      className='width-full'
      formatValue={formatValue}
      menuAlign='end'
      onOpenChange={handleOpenChange}
      onValueChange={handleValueChange}
      placeholder={placeholder}
      placeholderClassName='content-default'
      size='Medium'
      value={value}>
      <MultiSelect.Menu>
        <MultiSelect.MenuSection>
          {selectableOptions.map((option) => (
            <MultiSelect.MenuItem key={option.value} title={option.label} value={option.value} />
          ))}
        </MultiSelect.MenuSection>
      </MultiSelect.Menu>
    </MultiSelect>
  );
};

export default DevelopmentItemsAssetTypeDropdown;
