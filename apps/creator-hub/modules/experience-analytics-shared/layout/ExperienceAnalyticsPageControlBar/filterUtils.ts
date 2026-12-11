import {
  clearCoreDependentFiltersOnDimensionChange,
  getCoreFilterQueryKey,
  getNewCoreFilterValues,
  mergeCoreFiltersIntoQueryParams,
  parseCoreQueryParamsToFilters,
  updateCoreFilterSingleValue,
  updateCoreFilterValues,
} from '@rbx/creator-analytics/core';
import { RAQIV2Dimension, RAQIV2UIPseudoDimension } from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { RAQIMetricFilter } from '@modules/clients/analytics';
import type { TAlertAnnotationSeverityDimension } from '../../constants/alertAnnotationConfigs';
import { AlertAnnotationSeverityDimension } from '../../constants/alertAnnotationConfigs';

export enum NonRAQIUIDimension {
  Version = 'Version',
  Text = 'Text',
  Subscription = 'Subscription',
  AvatarItemCategory = 'AvatarItemCategory',
  SalesType = 'SalesType',
  UserId = 'UserId',
}

export type NonRAQIUIFilterDimension = NonRAQIUIDimension | TAlertAnnotationSeverityDimension;
export type UIFilterDimension = NonRAQIUIFilterDimension | TRAQIV2Dimension;
export type UIFilter = RAQIMetricFilter<UIFilterDimension>;
export type UIFilters = UIFilter[];

export type UIFilterChangeOptions = {
  readonly hydrate?: boolean;
};

/**
 * Options for a single control's change. Apply with `applyFilterValueChange`,
 * then pass only `toUIFilterChangeOptions(options)` on to the filter store.
 */
export type UIFilterValueChangeOptions = UIFilterChangeOptions & {
  /**
   * Parent filters to write together with this change. Place Version can use
   * the only Place option as an implied parent that is not in filter state;
   * picking a version writes that Place alongside it so the saved query stays
   * scoped to it.
   */
  readonly parentFilters?: Readonly<UIFilters>;
};

/** Narrow a control's change options to what the filter store accepts. */
export const toUIFilterChangeOptions = (
  options?: UIFilterValueChangeOptions,
): UIFilterChangeOptions | undefined =>
  options?.hydrate === undefined ? undefined : { hydrate: options.hydrate };

export function getCurrentDimensionValues<T extends string>(
  filters: Readonly<UIFilters>,
  target: UIFilterDimension,
  defaultOptions: T[],
): T[] {
  for (const { dimension, values } of filters) {
    if (dimension === target) {
      if (values.length) {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- documented contract: caller narrows T via defaultOptions
        return values as T[];
      }
      break;
    }
  }
  return defaultOptions;
}

export function getCurrentDimensionSingleValue<T extends string>(
  filters: Readonly<UIFilters>,
  target: UIFilterDimension,
  defaultOption: T,
): T {
  const [value] = getCurrentDimensionValues(filters, target, [defaultOption]);
  return value;
}

export function updateFilterValues<T extends string>(
  filters: Readonly<UIFilters>,
  target: UIFilterDimension,
  values: T[] | null,
): UIFilters {
  return updateCoreFilterValues<UIFilterDimension>(filters, target, values);
}

export function updateFilterSingleValue<T extends string>(
  filters: Readonly<UIFilters>,
  target: UIFilterDimension,
  value: T | null,
): UIFilters {
  return updateCoreFilterSingleValue<UIFilterDimension>(filters, target, value);
}

// A legacy Version URL selection must also be cleared when Place changes.
export const FILTER_PREREQUISITES: Partial<
  Record<UIFilterDimension, readonly UIFilterDimension[]>
> = {
  [RAQIV2Dimension.PlaceVersion]: [RAQIV2Dimension.Place],
  [RAQIV2Dimension.FirstSeenPlaceVersion]: [RAQIV2Dimension.Place],
  [NonRAQIUIDimension.Version]: [RAQIV2Dimension.Place],
};

export function clearDependentFiltersOnDimensionChange(
  filters: Readonly<UIFilters>,
  changedDimension: UIFilterDimension,
): UIFilters {
  return clearCoreDependentFiltersOnDimensionChange<UIFilterDimension>(
    filters,
    changedDimension,
    FILTER_PREREQUISITES,
  );
}

/**
 * Apply the control's value and any implied parents in one update. Invalidate
 * dependents of the edited control only: editing Place clears its versions,
 * but choosing a version together with its implied Place must keep that version.
 */
export function applyFilterValueChange(
  filters: Readonly<UIFilters>,
  target: UIFilterDimension,
  values: string[] | null,
  options?: UIFilterValueChangeOptions,
): UIFilters {
  const withParents = (options?.parentFilters ?? []).reduce<UIFilters>(
    (acc, parent) => updateFilterValues(acc, parent.dimension, parent.values),
    [...filters],
  );
  return clearDependentFiltersOnDimensionChange(
    updateFilterValues(withParents, target, values),
    target,
  );
}

type FilterQueryKey = string;
type QueryParams = { [k: FilterQueryKey]: string | string[] | null | undefined };

const ALL_KNOWN_UI_DIMENSIONS: readonly UIFilterDimension[] = [
  ...Object.values(NonRAQIUIDimension),
  ...Object.values(RAQIV2Dimension),
  ...Object.values(RAQIV2UIPseudoDimension),
  ...Object.values(AlertAnnotationSeverityDimension),
];

const queryKeyToFilterBarDimension: Record<string, UIFilterDimension> = {};
export const filterBarDimensionToQueryKey: Partial<Record<UIFilterDimension, string>> = {};
ALL_KNOWN_UI_DIMENSIONS.forEach((dim) => {
  const queryKey = getCoreFilterQueryKey(dim);
  queryKeyToFilterBarDimension[queryKey] = dim;
  filterBarDimensionToQueryKey[dim] = queryKey;
});

export const queryParamsToUIFilters = (rawFilterParams: Readonly<QueryParams>): UIFilters =>
  parseCoreQueryParamsToFilters<UIFilterDimension>(
    rawFilterParams,
    (urlKey) => queryKeyToFilterBarDimension[urlKey],
    RAQIV2Dimension.Place,
  );

export const getQueryForDimension = (dimension: UIFilterDimension): FilterQueryKey =>
  getCoreFilterQueryKey(dimension);

export const mergeUIFiltersIntoQueryParams = (
  newFilters: Readonly<UIFilters>,
  priorRawParams: Readonly<QueryParams>,
  knownDimensions: Readonly<Array<UIFilterDimension>>,
): QueryParams => mergeCoreFiltersIntoQueryParams(newFilters, priorRawParams, knownDimensions);

function getFilterValuesForDimension<DimensionValue extends string>(
  filters: UIFilters,
  dim: UIFilterDimension,
  defaultValues: DimensionValue[] | null,
): DimensionValue[] | null {
  const matchingFilter = filters.filter((filter) => filter.dimension === dim);
  if (matchingFilter && matchingFilter[0]?.values) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- assume dimension values are correct
    return matchingFilter[0].values as DimensionValue[];
  }
  return defaultValues;
}

export function getFilterValueForDimension<DimensionValue extends string>(
  filters: UIFilters,
  dim: UIFilterDimension,
  defaultValue: DimensionValue | null,
): DimensionValue | null {
  const values = getFilterValuesForDimension(filters, dim, defaultValue ? [defaultValue] : []);
  return values?.[0] ?? null;
}

export function getNewFilterValues<T extends string>(
  current: T[],
  given: T[],
  blankOption: T,
  defaultOptions?: T[],
): T[] | null {
  return getNewCoreFilterValues(current, given, blankOption, defaultOptions);
}
