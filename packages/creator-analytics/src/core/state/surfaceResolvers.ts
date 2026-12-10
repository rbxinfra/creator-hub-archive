import { subDays } from '@rbx/core';
import type { DimensionMetadata } from '../types/metadata';
import {
  AnalyticsDateRangeType,
  AnalyticsDimensionValueType,
  type AnalyticsGranularity,
} from '../types/protocol';
import { calculateDatesFromRangeType, getSafeDefaultRange } from '../utils/dateRange';
import {
  getSelectableDimensionPresetValues,
  getUnsupportedDimensionFilterValues,
} from '../utils/dimensionValues';
import {
  getClosestAllowedGranularity,
  getSeriesDefaultGranularity,
} from '../utils/seriesGranularities';

const DEFAULT_MIN_DATE_DAYS_AGO = 365;
const FALLBACK_MIN_DATE_DAYS_AGO = 40;
const DAY_OFFSET_INCLUSIVE = 1;

const getCoreMinDate = (daysAgoFromToday?: number, now = new Date()): Date => {
  const daysAgo = daysAgoFromToday || FALLBACK_MIN_DATE_DAYS_AGO;
  return subDays(now, daysAgo - DAY_OFFSET_INCLUSIVE);
};

export type CoreSurfaceDateRangeConfig = {
  readonly supportedRanges: readonly AnalyticsDateRangeType[];
  readonly defaultRange: AnalyticsDateRangeType;
  readonly minStartDate?: Date;
  readonly maxStartDateOffsetDays?: number;
  readonly maxRangeDays?: number;
};

export type CoreDefaultDateRangeSelection =
  | { readonly type: 'Preset'; readonly rangeType: AnalyticsDateRangeType }
  | { readonly type: 'Custom'; readonly startTime: Date; readonly endTime: Date };

export const calculateCoreDateRangeBounds = (
  config: CoreSurfaceDateRangeConfig | undefined,
  maxEndDateOverride?: Date,
  now = new Date(),
): { minStartDate: Date; maxEndDate: Date } => {
  const maxEndDate = maxEndDateOverride ?? now;

  let minStartDate: Date;
  if (config?.minStartDate && config?.maxStartDateOffsetDays) {
    const offsetDate = getCoreMinDate(config.maxStartDateOffsetDays, now);
    minStartDate = config.minStartDate > offsetDate ? config.minStartDate : offsetDate;
  } else if (config?.minStartDate) {
    minStartDate = config.minStartDate;
  } else if (config?.maxStartDateOffsetDays) {
    minStartDate = getCoreMinDate(config.maxStartDateOffsetDays, now);
  } else {
    minStartDate = getCoreMinDate(DEFAULT_MIN_DATE_DAYS_AGO, now);
  }

  return { minStartDate, maxEndDate };
};

export const resolveSurfaceDateRangeState = ({
  rawRangeType,
  rawMinTime,
  rawMaxTime,
  dateRangeConfig,
  defaultDateRangeSelection,
  maxEndDateOverride,
  now,
  bounds,
}: {
  readonly rawRangeType: AnalyticsDateRangeType | null | undefined;
  readonly rawMinTime?: number | null;
  readonly rawMaxTime?: number | null;
  readonly dateRangeConfig: CoreSurfaceDateRangeConfig | undefined;
  readonly defaultDateRangeSelection?: CoreDefaultDateRangeSelection;
  readonly maxEndDateOverride?: Date;
  readonly now?: Date;
  readonly bounds?: ReturnType<typeof calculateCoreDateRangeBounds>;
}): {
  readonly rangeType: AnalyticsDateRangeType;
  readonly startDate: Date;
  readonly endDate: Date;
  readonly minStartDate: Date;
  readonly maxEndDate: Date;
} => {
  const { minStartDate, maxEndDate } =
    bounds ?? calculateCoreDateRangeBounds(dateRangeConfig, maxEndDateOverride, now);

  const supportedRanges = dateRangeConfig?.supportedRanges;
  const defaultRange = dateRangeConfig?.defaultRange;

  let rangeType: AnalyticsDateRangeType;
  if (!rawRangeType) {
    if (defaultDateRangeSelection?.type === 'Custom') {
      rangeType = supportedRanges?.includes(AnalyticsDateRangeType.Custom)
        ? AnalyticsDateRangeType.Custom
        : getSafeDefaultRange(supportedRanges, defaultRange);
    } else if (defaultDateRangeSelection?.type === 'Preset') {
      rangeType = getSafeDefaultRange(supportedRanges, defaultDateRangeSelection.rangeType);
    } else {
      rangeType = getSafeDefaultRange(supportedRanges, defaultRange);
    }
  } else if (supportedRanges && !supportedRanges.includes(rawRangeType)) {
    rangeType = getSafeDefaultRange(supportedRanges, defaultRange);
  } else {
    rangeType = rawRangeType;
  }

  const customDefaultBounds =
    !rawRangeType &&
    defaultDateRangeSelection?.type === 'Custom' &&
    rangeType === AnalyticsDateRangeType.Custom
      ? {
          minTime: defaultDateRangeSelection.startTime.getTime(),
          maxTime: defaultDateRangeSelection.endTime.getTime(),
        }
      : undefined;

  const { startDate, endDate } = calculateDatesFromRangeType({
    rangeType,
    customMinTime: rawMinTime ?? customDefaultBounds?.minTime,
    customMaxTime: rawMaxTime ?? customDefaultBounds?.maxTime,
    maxEndDate,
    minStartDate,
    maxRangeDays: dateRangeConfig?.maxRangeDays,
  });

  return {
    rangeType,
    startDate,
    endDate,
    minStartDate,
    maxEndDate,
  };
};

export type CoreSurfaceGranularityConfig =
  | { readonly fixed: AnalyticsGranularity }
  | { readonly options: readonly AnalyticsGranularity[] };

export const resolveSurfaceGranularityState = ({
  rawGranularity,
  granularityConfig,
  defaultGranularity,
  startDate,
  endDate,
}: {
  readonly rawGranularity: AnalyticsGranularity | null | undefined;
  readonly granularityConfig?: CoreSurfaceGranularityConfig;
  readonly defaultGranularity?: AnalyticsGranularity;
  readonly startDate: Date;
  readonly endDate: Date;
}): AnalyticsGranularity => {
  if (granularityConfig && 'fixed' in granularityConfig) {
    return granularityConfig.fixed;
  }

  const supportedGranularities =
    granularityConfig && 'options' in granularityConfig ? granularityConfig.options : [];

  return getClosestAllowedGranularity({
    startDate,
    endDate,
    granularity:
      rawGranularity ?? defaultGranularity ?? getSeriesDefaultGranularity(startDate, endDate),
    supportedGranularities,
  });
};

/** Honor old shared URLs: prefer the configured selectable stand-in (e.g. LatestPlaceVersion),
 * keep the raw dimension if still supported, then try the host's replacement for retired IDs. */
export const resolveSurfaceBreakdownState = <TDimension extends string = string>({
  rawBreakdown,
  supportedDimensions,
  defaultBreakdown = [],
  mapSelectableDimension,
  resolveReplacementDimension,
}: {
  readonly rawBreakdown: readonly TDimension[] | undefined;
  readonly supportedDimensions: readonly TDimension[];
  readonly defaultBreakdown?: readonly TDimension[];
  readonly mapSelectableDimension?: (dimension: TDimension) => TDimension;
  readonly resolveReplacementDimension?: (
    dimension: TDimension,
    supported: ReadonlySet<string>,
  ) => TDimension | null;
}): TDimension[] => {
  if (rawBreakdown === undefined) {
    return defaultBreakdown.length > 0 ? [...defaultBreakdown] : [];
  }

  const supported = new Set<string>(supportedDimensions);
  const supportedTyped = new Map<string, TDimension>(supportedDimensions.map((dim) => [dim, dim]));
  const resolved: TDimension[] = [];
  const seen = new Set<TDimension>();

  for (const dimension of rawBreakdown) {
    const mapped = mapSelectableDimension ? mapSelectableDimension(dimension) : dimension;
    const kept =
      supportedTyped.get(mapped) ??
      supportedTyped.get(dimension) ??
      (resolveReplacementDimension ? resolveReplacementDimension(dimension, supported) : null);
    if (kept === null || kept === undefined || seen.has(kept)) {
      continue;
    }
    seen.add(kept);
    resolved.push(kept);
  }

  return resolved;
};

export type CoreFilterEntry<TDimension extends string = string> = {
  dimension: TDimension;
  values: string[];
};

export const filterValuesSupportedByDimensionMeta = (
  meta: Pick<DimensionMetadata, 'valueType' | 'values'> | undefined,
  values: readonly string[],
): string[] => {
  if (!meta?.values) {
    return [...values];
  }
  if (meta.valueType === AnalyticsDimensionValueType.Enum) {
    const supported = new Set(getSelectableDimensionPresetValues(meta).map((entry) => entry.value));
    return values.filter((value) => supported.has(value));
  }
  const denied = getUnsupportedDimensionFilterValues(meta);
  return values.filter((value) => !denied.has(value));
};

/** Migrate superseded URL filters and apply defaults in a single update. Two separate writes
 * in a render tick would merge into the same stale query params. Returning superseded IDs as
 * known dimensions lets the host clear their legacy URL keys. */
export const resolveSurfaceFilterMigrationAndDefaults = <
  TDimension extends string = string,
  TReplacement extends TDimension = TDimension,
>({
  knownFilters,
  knownDimensions,
  defaultFilters = [],
  resolveReplacementDimension,
  filterValuesForDimension,
}: {
  readonly knownFilters: readonly CoreFilterEntry<TDimension>[];
  readonly knownDimensions: readonly TDimension[];
  readonly defaultFilters?: readonly CoreFilterEntry<TDimension>[];
  readonly resolveReplacementDimension?: (
    dimension: TDimension,
    supported: ReadonlySet<string>,
  ) => TReplacement | null;
  readonly filterValuesForDimension?: (
    dimension: TReplacement,
    values: readonly string[],
  ) => string[];
}): {
  readonly shouldUpdate: boolean;
  readonly nextFilters: CoreFilterEntry<TDimension>[];
  readonly updatedKnownDimensions: TDimension[];
} => {
  const knownDimensionSet = new Set<string>(knownDimensions);
  const currentFilters = knownFilters.filter(({ dimension }) => knownDimensionSet.has(dimension));

  const supersededDimensions: TDimension[] = [];
  const migratedFilters: CoreFilterEntry<TDimension>[] = [];

  knownFilters.forEach(({ dimension, values }) => {
    const replacement = resolveReplacementDimension
      ? resolveReplacementDimension(dimension, knownDimensionSet)
      : null;
    if (replacement === null) {
      return;
    }
    supersededDimensions.push(dimension);
    const isReplacementSet = [...currentFilters, ...migratedFilters].some(
      (filter) => filter.dimension === replacement,
    );
    const replacementValues = filterValuesForDimension
      ? filterValuesForDimension(replacement, values)
      : [...values];
    if (!isReplacementSet && replacementValues.length > 0) {
      migratedFilters.push({ dimension: replacement, values: replacementValues });
    }
  });

  const filtersBeforeDefaults = [...currentFilters, ...migratedFilters];
  const initFilters = defaultFilters.filter(
    (filter) =>
      knownDimensionSet.has(filter.dimension) &&
      !filtersBeforeDefaults.some((f) => f.dimension === filter.dimension),
  );

  const shouldUpdate = supersededDimensions.length > 0 || initFilters.length > 0;
  return {
    shouldUpdate,
    nextFilters: [...filtersBeforeDefaults, ...initFilters],
    updatedKnownDimensions: [...knownDimensions, ...supersededDimensions],
  };
};

/** 'None' hides user-selectable annotations; host-mandated default alerts still apply. */
export const resolveSurfaceAnnotationTypes = <TAnnotationType extends string = string>({
  rawAnnotations,
  supportedAnnotationTypes,
  defaultAnnotationTypes,
  isAlertType,
}: {
  readonly rawAnnotations: readonly (TAnnotationType | 'None')[] | null | undefined;
  readonly supportedAnnotationTypes: readonly TAnnotationType[];
  readonly defaultAnnotationTypes: readonly TAnnotationType[];
  readonly isAlertType: (type: TAnnotationType) => boolean;
}): (TAnnotationType | 'None')[] => {
  const shouldApplyDefaults = !rawAnnotations?.length;
  const defaultAlertAnnotations = defaultAnnotationTypes.filter(isAlertType);

  if (shouldApplyDefaults) {
    return defaultAnnotationTypes.length > 0 ? [...defaultAnnotationTypes] : [];
  }

  const supportedSet: ReadonlySet<string> = new Set(supportedAnnotationTypes);
  const userSelectedTypes = rawAnnotations.filter(
    (type): type is TAnnotationType | 'None' => type === 'None' || supportedSet.has(type),
  );

  if (userSelectedTypes.length === 1 && userSelectedTypes[0] === 'None') {
    return defaultAlertAnnotations.length > 0 ? [...defaultAlertAnnotations] : ['None'];
  }

  const merged: (TAnnotationType | 'None')[] = [...userSelectedTypes];
  defaultAlertAnnotations.forEach((alertType) => {
    if (!merged.includes(alertType)) {
      merged.push(alertType);
    }
  });

  return merged;
};
