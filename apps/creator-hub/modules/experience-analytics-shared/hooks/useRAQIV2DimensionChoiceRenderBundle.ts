'use memo';

import { useMemo, useCallback } from 'react';
import { getConfiguredVisibleDimensionOptions } from '@rbx/creator-analytics/configured';
import {
  RAQIV2DimensionDisplayConfig,
  RAQIV2DimensionValueType,
} from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2APIMetric, TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { FormattedText } from '@modules/analytics-translations/types';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type {
  RAQIV2APIQueryFilter,
  RAQIV2BreakdownValue,
  RAQIV2ChartResource,
} from '@modules/clients/analytics';
import { getSingleDimensionBreakdownLabel } from '../adapters/genericRAQIV2ChartAdapter';
import type TDateRangeSelection from '../types/DateRangeSelection';
import { getSupportedFilterDimensionOptions } from '../utils/getAPIMetricFromUIMetric';
import { getUIMetric } from '../utils/getUIMetric';
import isMetricFanoutDimension from '../utils/isMetricFanoutDimension';
import useRAQIV2DimensionValuesRequest from './useRAQIV2DimensionValuesRequest';
import useRAQIV2TranslationDependencies from './useRAQIV2TranslationDependencies';

const getVisibleOptions = <TDimension extends TRAQIV2Dimension>(
  config: (typeof RAQIV2DimensionDisplayConfig)[TDimension],
  dataValues: RAQIV2BreakdownValue[] | undefined,
  {
    onlyFilterSupportedValues = false,
    supportedValues,
  }: { onlyFilterSupportedValues?: boolean; supportedValues?: readonly string[] } = {},
): string[] => {
  return getConfiguredVisibleDimensionOptions(config, dataValues, {
    onlyFilterSupportedValues,
    supportedValues,
    onUnsupportedRemainingSort: logAnalyticsError,
  });
};

/**
 * TODO(gperkins@20240725): DSA-2963 -- we would like use TDimensionToBreakdownValues, e.g...
 *
 * const useRAQIV2DimensionChoiceRenderBundle = <T extends RAQIV2Dimension>(
 *   raqiDimension: T,
 *   contextMetrics: TRAQIV2APIMetric[],
 * ): {
 *   enumOptions: TDimensionToBreakdownValues<T>[];
 *   isDataLoading: boolean;
 *   formatOption: (option: TDimensionToBreakdownValues<T>) => FormattedText;
 * } => {
 *
 * But this causes downstream errors in ExperienceAnalyticsPageFilterChoiceDynamicRAQIV2.
 *
 * NOTE(gperkins@20250319): I am not sure that would be valuable enough to be worth it.
 */

const useRAQIV2DimensionChoiceRenderBundle = (
  resource: RAQIV2ChartResource,
  raqiDimension: TRAQIV2Dimension,
  contextMetrics: TRAQIV2APIMetric[],
  dateRangeSelection?: TDateRangeSelection,
  options?: {
    onlyFilterSupportedValues?: boolean;
    // Optional filters to scope dimension value lookup. Lets dependent
    // dimensions (e.g. PlaceVersion narrowed by the currently selected Place)
    // request only the relevant subset of options.
    filter?: readonly RAQIV2APIQueryFilter[];
    // When true, `isDataLoading` flips back on whenever the request inputs
    // change (e.g. a new dimension) instead of only on the first load, so
    // callers never render the previous request's values as the current ones.
    refetchShouldSetLoading?: boolean;
  },
): {
  enumOptions: string[];
  isDataLoading: boolean;
  formatOption: (option: string) => FormattedText;
} => {
  // TODO(gperkins@20250319): DSA-4195 We should be able to "Go to definition"
  // into RAQIV2DimensionDisplayConfig in creator-analytics-config source
  const { valueType: dimensionValueType } = RAQIV2DimensionDisplayConfig[raqiDimension];
  const translationDependencies = useRAQIV2TranslationDependencies();
  const onlyFilterSupportedValues = options?.onlyFilterSupportedValues ?? false;
  const filter = options?.filter;
  const supportedValues = useMemo(
    () =>
      isMetricFanoutDimension(raqiDimension)
        ? getSupportedFilterDimensionOptions(contextMetrics.map(getUIMetric), raqiDimension)
        : undefined,
    [contextMetrics, raqiDimension],
  );
  const refetchShouldSetLoading = options?.refetchShouldSetLoading ?? false;
  const requestOptions = useMemo(() => ({ refetchShouldSetLoading }), [refetchShouldSetLoading]);

  const { data, isDataLoading, isResponseFailed } = useRAQIV2DimensionValuesRequest(
    resource,
    raqiDimension,
    contextMetrics,
    dateRangeSelection,
    filter,
    requestOptions,
  );
  // useApiRequest retains the last success while a replacement is pending or
  // failed. Scoped pickers must not treat a previous range's values as current.
  const currentValues =
    refetchShouldSetLoading && (isDataLoading || isResponseFailed) ? undefined : data?.values;
  const visibleOptions = useMemo(
    () =>
      getVisibleOptions(RAQIV2DimensionDisplayConfig[raqiDimension], currentValues, {
        onlyFilterSupportedValues,
        supportedValues,
      }),
    [raqiDimension, currentValues, onlyFilterSupportedValues, supportedValues],
  );

  const formatOption = useCallback(
    // TODO(gperkins@20240725): DSA-2963 -- option: TDimensionToBreakdownValues<T>
    (option: string) => {
      switch (dimensionValueType) {
        case RAQIV2DimensionValueType.DynamicWithPreset:
        case RAQIV2DimensionValueType.Dynamic: {
          const findValue = data?.values?.find((value) => value.value === option);
          if (findValue) {
            /**
             * NOTE(gperkins@20240514): Best case we can use the combined formatter,
             * potentially using the display value.
             */
            return getSingleDimensionBreakdownLabel(findValue, translationDependencies).name;
          }
          /**
           * NOTE(gperkins@20240514): The filter has a value which isn't in the current range.
           *
           * e.g:
           * - if its query parameter was manually edited, or
           * - if the value appears in the data set but outside the current time range
           *  (so it doesn't appear in the dimension values response we made)
           *
           * In these cases we fall back to the dimension renderer's formatter.
           */
          return getSingleDimensionBreakdownLabel(
            { dimension: raqiDimension, value: option },
            translationDependencies,
          ).name;
        }
        case RAQIV2DimensionValueType.Enum: {
          return getSingleDimensionBreakdownLabel(
            { dimension: raqiDimension, value: option },
            translationDependencies,
          ).name;
        }
        default: {
          const exhaustiveCheck: never = dimensionValueType;
          throw new Error(`Unhandled dimension value type formatter ${String(exhaustiveCheck)}`);
        }
      }
    },
    [data?.values, dimensionValueType, raqiDimension, translationDependencies],
  );

  return { enumOptions: visibleOptions, isDataLoading, formatOption };
};

export default useRAQIV2DimensionChoiceRenderBundle;
export { getVisibleOptions };
