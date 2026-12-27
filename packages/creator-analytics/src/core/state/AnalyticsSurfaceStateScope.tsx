import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
  type SetStateAction,
} from 'react';
import type { CoreQueryFilter } from '../client/gatewayClient';
import {
  AnalyticsAnnotationType,
  type AnalyticsDateRangeType,
  type AnalyticsGranularity,
  AnalyticsFilterOperation,
} from '../types/protocol';
import type { TComparisonOffset } from '../utils/comparisonRange';
import { UI_GRANULARITIES } from '../utils/seriesGranularities';
import {
  calculateCoreDateRangeBounds,
  resolveSurfaceAnnotationTypes,
  resolveSurfaceBreakdownState,
  resolveSurfaceDateRangeState,
  resolveSurfaceGranularityState,
  type CoreDefaultDateRangeSelection,
  type CoreFilterEntry,
  type CoreSurfaceDateRangeConfig,
  type CoreSurfaceGranularityConfig,
} from './surfaceResolvers';

export type AnalyticsSurfaceComparisonState = {
  readonly enabled: boolean;
} & (
  | { readonly relativeOffset?: TComparisonOffset; readonly customStartDate?: never }
  | { readonly customStartDate: Date; readonly relativeOffset?: never }
);

export type AnalyticsSurfaceScopeValue = {
  readonly startDate: Date;
  readonly endDate: Date;
  readonly minStartDate: Date;
  readonly maxEndDate: Date;
  readonly rangeType: AnalyticsDateRangeType;
  readonly supportedRanges?: readonly AnalyticsDateRangeType[];
  readonly maxRangeDays?: number;
  readonly setRangeType: (rangeType: AnalyticsDateRangeType) => void;
  readonly setCustomDateRange: (
    minDate: Date | null,
    maxDate: Date | null,
    rangeType: AnalyticsDateRangeType,
  ) => void;

  readonly granularity: AnalyticsGranularity;
  readonly setGranularity: (granularity: AnalyticsGranularity) => void;

  readonly breakdown: readonly string[];
  readonly setBreakdown: (breakdown: string[]) => void;

  readonly filters: readonly CoreFilterEntry[];
  readonly queryFilters: readonly CoreQueryFilter[];
  readonly setFilters: (filters: SetStateAction<readonly CoreFilterEntry[]>) => void;

  readonly supportedAnnotationTypes: readonly AnalyticsAnnotationType[];
  readonly defaultAnnotationTypes: readonly AnalyticsAnnotationType[];
  readonly selectedAnnotationTypes: readonly (AnalyticsAnnotationType | 'None')[];
  readonly setSelectedAnnotationTypes: (nextTypes: Array<AnalyticsAnnotationType | 'None'>) => void;

  readonly comparison: AnalyticsSurfaceComparisonState;
  readonly setComparison: (comparison: AnalyticsSurfaceComparisonState) => void;
};

const AnalyticsSurfaceStateContext = createContext<AnalyticsSurfaceScopeValue | null>(null);
AnalyticsSurfaceStateContext.displayName = 'AnalyticsSurfaceStateScope';

// Query observers only need to subscribe to readiness, not to every control selection.
const DateRangePendingContext = createContext(false);
export const useSurfaceQueryReadiness = (eligible: boolean) => {
  const pending = useContext(DateRangePendingContext);
  return { isActive: eligible && !pending, isWaitingForDates: eligible && pending };
};

/** Unresolved selections. The same surface rules apply to local and host-controlled values. */
export type AnalyticsSurfaceSelection = {
  readonly rangeType?: AnalyticsDateRangeType;
  readonly minTime?: number | null;
  readonly maxTime?: number | null;
  readonly granularity?: AnalyticsGranularity;
  readonly breakdown?: readonly string[];
  readonly annotations?: readonly (AnalyticsAnnotationType | 'None')[];
  readonly filters?: readonly CoreFilterEntry[];
};

export type AnalyticsSurfaceBinding = {
  readonly value: AnalyticsSurfaceSelection;
  readonly onChange: (
    patch: AnalyticsSurfaceSelection,
    filterDimensions?: readonly string[],
  ) => void;
};

export type AnalyticsSurfaceStateScopeProps = {
  readonly binding?: AnalyticsSurfaceBinding;
  readonly dateRangeConfig?: CoreSurfaceDateRangeConfig;
  readonly defaultDateRangeSelection?: CoreDefaultDateRangeSelection;
  readonly maxEndDateOverride?: Date;
  readonly dateRangePending?: boolean;
  readonly granularityConfig?: CoreSurfaceGranularityConfig;
  readonly defaultGranularity?: AnalyticsGranularity;
  readonly supportedBreakdownDimensions?: readonly string[];
  readonly defaultBreakdown?: readonly string[];
  readonly defaultFilters?: readonly CoreFilterEntry[];
  readonly supportedAnnotationTypes?: readonly AnalyticsAnnotationType[];
  readonly defaultAnnotationTypes?: readonly AnalyticsAnnotationType[];
  /** Omit to allow any filter. Filterability and breakdown support are independent. */
  readonly supportedFilterDimensions?: readonly string[];
  readonly defaultComparison?: AnalyticsSurfaceComparisonState;
  readonly children: ReactNode;
};

const EMPTY_STRING_ARRAY: readonly string[] = [];
const EMPTY_ANNOTATION_TYPES: readonly AnalyticsAnnotationType[] = [];
const EMPTY_DEFAULT_ANNOTATIONS: readonly AnalyticsAnnotationType[] = [];
const EMPTY_FILTER_ARRAY: readonly CoreFilterEntry[] = [];
const DEFAULT_COMPARISON_STATE: AnalyticsSurfaceComparisonState = { enabled: false };
const DEFAULT_GRANULARITY_CONFIG = { options: UI_GRANULARITIES };

const ALERT_TYPES: ReadonlySet<AnalyticsAnnotationType> = new Set([
  AnalyticsAnnotationType.MemoryStoreMemoryUsageAlert,
  AnalyticsAnnotationType.MemoryStoreRequestsAlert,
  AnalyticsAnnotationType.ClientCrashRateNotStableAlert,
]);
export const isCoreAlertAnnotationType = (type: AnalyticsAnnotationType): boolean =>
  ALERT_TYPES.has(type);

export const AnalyticsSurfaceStateScope = ({
  binding,
  dateRangeConfig,
  defaultDateRangeSelection,
  maxEndDateOverride,
  dateRangePending = false,
  granularityConfig = DEFAULT_GRANULARITY_CONFIG,
  defaultGranularity,
  supportedBreakdownDimensions,
  defaultBreakdown = EMPTY_STRING_ARRAY,
  defaultFilters = EMPTY_FILTER_ARRAY,
  supportedAnnotationTypes = EMPTY_ANNOTATION_TYPES,
  defaultAnnotationTypes = EMPTY_DEFAULT_ANNOTATIONS,
  supportedFilterDimensions,
  defaultComparison = DEFAULT_COMPARISON_STATE,
  children,
}: AnalyticsSurfaceStateScopeProps) => {
  const [local, setLocal] = useState<AnalyticsSurfaceSelection>({});
  const {
    rangeType: rawRangeType,
    minTime: rawMinTime,
    maxTime: rawMaxTime,
    granularity: rawGranularity,
    breakdown: rawBreakdown,
    annotations: rawSelectedAnnotationTypes,
    filters: rawFilters,
  } = binding?.value ?? local;
  const onChange = binding?.onChange;
  const update = useCallback(
    (patch: AnalyticsSurfaceSelection) => {
      if (onChange) {
        onChange(patch);
      } else {
        setLocal((previous) => ({ ...previous, ...patch }));
      }
    },
    [onChange],
  );
  const [rawComparison, setComparison] = useState<AnalyticsSurfaceComparisonState>();
  const comparison = rawComparison ?? defaultComparison;
  const resolveFilters = useCallback(
    (selection = defaultFilters) =>
      supportedFilterDimensions
        ? selection.filter(({ dimension }) => supportedFilterDimensions.includes(dimension))
        : selection,
    [defaultFilters, supportedFilterDimensions],
  );
  const filters = useMemo(() => resolveFilters(rawFilters), [rawFilters, resolveFilters]);
  const setFilters = useCallback<AnalyticsSurfaceScopeValue['setFilters']>(
    (next) => {
      if (onChange) {
        onChange(
          { filters: typeof next === 'function' ? next(filters) : next },
          supportedFilterDimensions,
        );
      } else {
        setLocal((previous) => ({
          ...previous,
          filters: typeof next === 'function' ? next(resolveFilters(previous.filters)) : next,
        }));
      }
    },
    [filters, onChange, resolveFilters, supportedFilterDimensions],
  );
  const bounds = useMemo(
    () => calculateCoreDateRangeBounds(dateRangeConfig, maxEndDateOverride),
    [dateRangeConfig, maxEndDateOverride],
  );

  const dateRangeState = useMemo(
    () =>
      resolveSurfaceDateRangeState({
        rawRangeType,
        rawMinTime,
        rawMaxTime,
        dateRangeConfig,
        defaultDateRangeSelection,
        bounds,
      }),
    [rawRangeType, rawMinTime, rawMaxTime, dateRangeConfig, defaultDateRangeSelection, bounds],
  );

  const granularity = useMemo(
    () =>
      resolveSurfaceGranularityState({
        rawGranularity,
        granularityConfig,
        defaultGranularity,
        startDate: dateRangeState.startDate,
        endDate: dateRangeState.endDate,
      }),
    [
      rawGranularity,
      granularityConfig,
      defaultGranularity,
      dateRangeState.startDate,
      dateRangeState.endDate,
    ],
  );

  const breakdown = useMemo(
    () =>
      resolveSurfaceBreakdownState({
        rawBreakdown: rawBreakdown ?? defaultBreakdown,
        supportedDimensions: supportedBreakdownDimensions ?? rawBreakdown ?? defaultBreakdown,
      }),
    [rawBreakdown, supportedBreakdownDimensions, defaultBreakdown],
  );

  const queryFilters = useMemo<CoreQueryFilter[]>(
    () =>
      filters
        .filter((entry) => entry.values.length > 0)
        .map((entry) => ({
          dimension: entry.dimension,
          operation: AnalyticsFilterOperation.Contains,
          values: entry.values,
        })),
    [filters],
  );

  const setRangeType = useCallback(
    (nextType: AnalyticsDateRangeType) => {
      update({ rangeType: nextType, minTime: null, maxTime: null });
    },
    [update],
  );

  const setCustomDateRange = useCallback(
    (minDate: Date | null, maxDate: Date | null, nextType: AnalyticsDateRangeType) => {
      update({
        rangeType: nextType,
        minTime: minDate ? minDate.getTime() : null,
        maxTime: maxDate ? maxDate.getTime() : null,
      });
    },
    [update],
  );

  const selectedAnnotationTypes = useMemo<Array<AnalyticsAnnotationType | 'None'>>(() => {
    return resolveSurfaceAnnotationTypes<AnalyticsAnnotationType>({
      rawAnnotations: rawSelectedAnnotationTypes,
      supportedAnnotationTypes,
      defaultAnnotationTypes,
      isAlertType: isCoreAlertAnnotationType,
    });
  }, [rawSelectedAnnotationTypes, supportedAnnotationTypes, defaultAnnotationTypes]);

  const value = useMemo<AnalyticsSurfaceScopeValue>(
    () => ({
      startDate: dateRangeState.startDate,
      endDate: dateRangeState.endDate,
      minStartDate: dateRangeState.minStartDate,
      maxEndDate: dateRangeState.maxEndDate,
      rangeType: dateRangeState.rangeType,
      supportedRanges: dateRangeConfig?.supportedRanges,
      maxRangeDays: dateRangeConfig?.maxRangeDays,
      setRangeType,
      setCustomDateRange,
      granularity,
      setGranularity: (next) => update({ granularity: next }),
      breakdown,
      setBreakdown: (next) => update({ breakdown: next }),
      filters,
      queryFilters,
      setFilters,
      supportedAnnotationTypes,
      defaultAnnotationTypes,
      selectedAnnotationTypes,
      setSelectedAnnotationTypes: (next) => update({ annotations: next }),
      comparison,
      setComparison,
    }),
    [
      update,
      dateRangeState,
      dateRangeConfig?.supportedRanges,
      dateRangeConfig?.maxRangeDays,
      setRangeType,
      setCustomDateRange,
      granularity,
      breakdown,
      filters,
      queryFilters,
      setFilters,
      supportedAnnotationTypes,
      defaultAnnotationTypes,
      selectedAnnotationTypes,
      comparison,
    ],
  );

  return (
    <DateRangePendingContext.Provider value={dateRangePending}>
      <AnalyticsSurfaceStateContext.Provider value={value}>
        {children}
      </AnalyticsSurfaceStateContext.Provider>
    </DateRangePendingContext.Provider>
  );
};

export const useAnalyticsSurfaceState = (): AnalyticsSurfaceScopeValue => {
  const ctx = useContext(AnalyticsSurfaceStateContext);
  if (!ctx) {
    throw new Error('useAnalyticsSurfaceState must be used within <AnalyticsSurfaceStateScope>.');
  }
  return ctx;
};

export const useOptionalAnalyticsSurfaceState = (): AnalyticsSurfaceScopeValue | null =>
  useContext(AnalyticsSurfaceStateContext);
