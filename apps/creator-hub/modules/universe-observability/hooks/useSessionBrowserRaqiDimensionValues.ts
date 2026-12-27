import { useMemo } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2MetricGranularity,
  type RAQIV2Dimension,
  type TRAQIV2APIMetric,
} from '@rbx/creator-analytics/configured';
import {
  RAQIV2ChartResourceType,
  type RAQIV2APIQueryFilter,
  type RAQIV2BreakdownValue,
  type RAQIV2ChartResource,
} from '@modules/clients/analytics';
import useRAQIV2DimensionValuesRequest from '@modules/experience-analytics-shared/hooks/useRAQIV2DimensionValuesRequest';
import useRAQIV2SortedDimensionValues from '@modules/experience-analytics-shared/hooks/useRAQIV2SortedDimensionValues';
import { DateRangeSelectionType } from '@modules/experience-analytics-shared/types/DateRangeSelection';
import { isLoadingRAQIV2Prerequisites } from '@modules/experience-analytics-shared/utils/RAQIV2InternalException';

const SESSION_BROWSER_RAQI_DIMENSION_DATE_RANGE = {
  type: DateRangeSelectionType.Preset,
  rangeType: RAQIV2DateRangeType.Last90Days,
  granularity: RAQIV2MetricGranularity.OneDay,
} as const;

export type SessionBrowserRaqiDimensionValueSort = 'dimensionConfig' | 'localeCompare';

export type SessionBrowserRaqiDimensionValues = {
  readonly options: string[];
  readonly displayValues: Readonly<Record<string, string>>;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly refresh: () => void;
};

const EMPTY_BREAKDOWN_VALUES: RAQIV2BreakdownValue[] = [];
const EMPTY_OPTIONS: string[] = [];
const EMPTY_DISPLAY_VALUES: Readonly<Record<string, string>> = {};
// Selecting a parent filter replaces the empty-metric short-circuit with a real
// request. Without this, that refetch keeps the previous null payload and the
// control reports an error until the new response arrives.
const DIMENSION_VALUES_REQUEST_OPTIONS = { refetchShouldSetLoading: true } as const;

const toDimensionOptions = (
  breakdownValues: readonly RAQIV2BreakdownValue[],
): { readonly options: string[]; readonly displayValues: Readonly<Record<string, string>> } => {
  const options: string[] = [];
  const displayValues: Record<string, string> = {};
  breakdownValues.forEach((entry) => {
    const { value, displayValue } = entry;
    if (value === undefined || value === '') {
      return;
    }
    options.push(value);
    if (displayValue !== undefined && displayValue !== '') {
      displayValues[value] = displayValue;
    }
  });
  return { options, displayValues };
};

const useSessionBrowserRaqiDimensionValues = (
  universeId: number,
  dimension: RAQIV2Dimension,
  contextMetrics: readonly TRAQIV2APIMetric[],
  sortMode: SessionBrowserRaqiDimensionValueSort,
  filter?: readonly RAQIV2APIQueryFilter[],
): SessionBrowserRaqiDimensionValues => {
  const resource = useMemo<RAQIV2ChartResource>(
    () => ({
      id: universeId,
      type: RAQIV2ChartResourceType.Universe,
      isLoading: universeId <= 0,
    }),
    [universeId],
  );
  const { data, isDataLoading, isResponseFailed, refresh } = useRAQIV2DimensionValuesRequest(
    resource,
    dimension,
    contextMetrics,
    SESSION_BROWSER_RAQI_DIMENSION_DATE_RANGE,
    filter,
    DIMENSION_VALUES_REQUEST_OPTIONS,
  );
  const sortedBreakdownValues = useRAQIV2SortedDimensionValues(
    dimension,
    data?.values ?? EMPTY_BREAKDOWN_VALUES,
  );
  const isResolving = isDataLoading || isLoadingRAQIV2Prerequisites(resource);

  const { options, displayValues } = useMemo(() => {
    const dimensionOptions = toDimensionOptions(sortedBreakdownValues);
    if (sortMode === 'localeCompare') {
      return {
        options: [...dimensionOptions.options].sort((left, right) => left.localeCompare(right)),
        displayValues: dimensionOptions.displayValues,
      };
    }
    return dimensionOptions;
  }, [sortedBreakdownValues, sortMode]);
  const isRequestEnabled = contextMetrics.length > 0;

  return {
    options: isRequestEnabled ? options : EMPTY_OPTIONS,
    displayValues: isRequestEnabled ? displayValues : EMPTY_DISPLAY_VALUES,
    isLoading: isResolving,
    // Null is both a prereq short-circuit and a finished empty payload; only
    // the latter is an error (`isResolving` avoids a failure flash on mount).
    // An empty metric list is the short-circuit used until a parent filter is chosen.
    isError: isRequestEnabled && !isResolving && (isResponseFailed || data === null),
    refresh,
  };
};

export default useSessionBrowserRaqiDimensionValues;
