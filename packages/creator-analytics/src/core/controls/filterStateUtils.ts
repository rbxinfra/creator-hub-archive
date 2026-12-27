import type { CoreFilterEntry } from '../state/surfaceResolvers';

const PARSE_INT_RADIX = 10;

export type CoreUIFilterChangeOptions = {
  readonly hydrate?: boolean;
};

export type PlaceFilterCoerceResult =
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'hydrate'; readonly values: readonly string[] };

export function updateCoreFilterValues<TDimension extends string>(
  filters: readonly CoreFilterEntry<TDimension>[],
  target: TDimension,
  values: readonly string[] | null,
): CoreFilterEntry<TDimension>[] {
  const shouldRemove = values === null || values.length === 0;
  const result: CoreFilterEntry<TDimension>[] = [];
  let edited = false;

  filters.forEach((filter) => {
    if (filter.dimension === target) {
      if (!shouldRemove) {
        result.push({
          dimension: target,
          values: [...values],
        });
      }
      edited = true;
    } else {
      result.push(filter);
    }
  });

  if (!edited && !shouldRemove) {
    result.push({ dimension: target, values: [...values] });
  }
  return result;
}

export function updateCoreFilterSingleValue<TDimension extends string>(
  filters: readonly CoreFilterEntry<TDimension>[],
  target: TDimension,
  value: string | null,
): CoreFilterEntry<TDimension>[] {
  return updateCoreFilterValues(filters, target, value !== null ? [value] : null);
}

export function clearCoreDependentFiltersOnDimensionChange<TDimension extends string>(
  filters: readonly CoreFilterEntry<TDimension>[],
  changedDimension: TDimension,
  prerequisites: Readonly<Record<string, readonly string[]>>,
): CoreFilterEntry<TDimension>[] {
  return filters.filter((filter) => !prerequisites[filter.dimension]?.includes(changedDimension));
}

export const getCoreFilterQueryKey = (dimension: string): string => `filter_${dimension}`;

export type RawFilterQueryParams = Readonly<Record<string, string | string[] | null | undefined>>;

export function parseCoreQueryParamsToFilters<TDimension extends string>(
  rawFilterParams: RawFilterQueryParams,
  resolveQueryKeyToDimension: (urlKey: string) => TDimension | undefined,
  placeDimension: TDimension,
): CoreFilterEntry<TDimension>[] {
  const result: CoreFilterEntry<TDimension>[] = [];
  Object.keys(rawFilterParams).forEach((urlKey) => {
    const rawValue = rawFilterParams[urlKey];
    const uiDimension = resolveQueryKeyToDimension(urlKey);
    if (!rawValue || !uiDimension) {
      return;
    }
    if (Array.isArray(rawValue)) {
      result.push({ dimension: uiDimension, values: rawValue });
    } else {
      result.push({ dimension: uiDimension, values: [rawValue] });
    }
  });

  return result.map((filter) => {
    if (filter.dimension === placeDimension) {
      return {
        dimension: filter.dimension,
        values: filter.values.map((value) => {
          const match = value.match(/\((\d+|-1)\)/);
          return match && match[1] ? match[1] : value;
        }),
      };
    }
    return filter;
  });
}

export function mergeCoreFiltersIntoQueryParams<TDimension extends string>(
  newFilters: readonly CoreFilterEntry<TDimension>[],
  priorRawParams: RawFilterQueryParams,
  knownDimensions: readonly TDimension[],
): Record<string, string | string[] | null | undefined> {
  const remainingKnownDimensions = new Set<string>(knownDimensions);
  const result: Record<string, string | string[] | null | undefined> = {};

  newFilters.forEach(({ dimension, values }) => {
    result[getCoreFilterQueryKey(dimension)] = values;
    remainingKnownDimensions.delete(dimension);
  });

  const unsetQueryKeys = new Set<string>();
  remainingKnownDimensions.forEach((dimension) => {
    unsetQueryKeys.add(getCoreFilterQueryKey(dimension));
  });

  Object.keys(priorRawParams).forEach((queryKey) => {
    if (unsetQueryKeys.has(queryKey)) {
      result[queryKey] = undefined;
    } else if (!Object.hasOwn(result, queryKey)) {
      result[queryKey] = priorRawParams[queryKey];
    }
  });

  return result;
}

export function getNewCoreFilterValues<T extends string>(
  current: readonly T[],
  given: readonly T[],
  blankOption: T,
  defaultOptions?: readonly T[],
): T[] | null {
  if (given.length === 0 && current.length === 0) {
    return defaultOptions ? [...defaultOptions] : null;
  }

  if (
    (!current.includes(blankOption) && given.includes(blankOption)) ||
    (current.length > 0 && given.length === 0)
  ) {
    return [blankOption];
  }

  return given.filter((option) => option !== blankOption);
}

/** A sole visible place can scope version choices without becoming a saved filter. */
export const getCoreImpliedParentPlaceId = (
  placeOptionIds: readonly string[],
): string | undefined => (placeOptionIds.length === 1 ? placeOptionIds[0] : undefined);

/**
 * Empty selections mean Experience, even if the current range has only one place.
 * Hydrate stale IDs without recording a user edit. A breakdown requiring a place
 * can replace a missing selection with the sole remaining option.
 */
export const coerceCorePlaceFilterValues = (
  selectedValues: readonly string[],
  placeOptionIds: readonly string[],
  { requiresPlace = false }: { readonly requiresPlace?: boolean } = {},
): PlaceFilterCoerceResult => {
  if (placeOptionIds.length === 0) {
    return { kind: 'unchanged' };
  }

  const optionSet = new Set(placeOptionIds);
  const validSelected = selectedValues.filter((value) => optionSet.has(value));
  if (validSelected.length === selectedValues.length) {
    return { kind: 'unchanged' };
  }

  if (validSelected.length === 0 && requiresPlace) {
    const impliedPlaceId = getCoreImpliedParentPlaceId(placeOptionIds);
    if (impliedPlaceId !== undefined) {
      return { kind: 'hydrate', values: [impliedPlaceId] };
    }
  }

  return { kind: 'hydrate', values: validSelected };
};

export const parseCorePlaceVersionSortKey = (raw: string): number => {
  const trimmed = raw.trim();
  const withoutPrefix =
    trimmed.startsWith('V') || trimmed.startsWith('v') ? trimmed.slice(1) : trimmed;
  const parsed = Number.parseInt(withoutPrefix, PARSE_INT_RADIX);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
};

export function sortCorePlaceVersionFilterOptionsDescending<T extends string>(
  options: readonly T[],
): T[] {
  return [...options].sort(
    (a, b) => parseCorePlaceVersionSortKey(b) - parseCorePlaceVersionSortKey(a),
  );
}

export const getCoreDynamicFilterMultipleSelectConfig = (
  dimension: string,
  effectiveSingular: boolean,
  multiSelectControlBarDimension: string,
): {
  readonly controlBarMultipleSelect: boolean;
  readonly filterDrawerMultipleSelect: boolean;
} => ({
  controlBarMultipleSelect: dimension === multiSelectControlBarDimension,
  filterDrawerMultipleSelect: !effectiveSingular,
});

export function computeCoreScopingFilters<
  TFilter extends CoreFilterEntry,
  TDimension extends string,
>(
  filters: readonly TFilter[],
  targetDimension: string,
  prerequisites: Readonly<Record<string, readonly string[]>>,
  nonScopingDimensions: ReadonlySet<string>,
  isAllowedApiDimension: (dimension: string) => dimension is TDimension,
): Array<TFilter & { dimension: TDimension }> {
  // A child's selected value must not narrow the options used to choose its parent.
  return filters.filter(
    (filter): filter is TFilter & { dimension: TDimension } =>
      filter.dimension !== targetDimension &&
      isAllowedApiDimension(filter.dimension) &&
      !prerequisites[filter.dimension]?.includes(targetDimension) &&
      !nonScopingDimensions.has(filter.dimension) &&
      filter.values.length > 0,
  );
}

export const areCoreFilterPrerequisitesSatisfied = (
  targetDimension: string,
  scopingFilters: readonly { readonly dimension: string; readonly values: readonly string[] }[],
  prerequisiteMap: Readonly<Record<string, readonly string[]>>,
): boolean => {
  const required = prerequisiteMap[targetDimension];
  if (!required || required.length === 0) {
    return true;
  }
  return required.every((reqDim) =>
    scopingFilters.some((f) => f.dimension === reqDim && f.values.length > 0),
  );
};
