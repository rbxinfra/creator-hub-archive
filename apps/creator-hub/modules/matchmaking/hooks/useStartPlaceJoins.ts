import { useCallback, useMemo, useState } from 'react';
import type { ChartDependencyStatus } from '@rbx/analytics-ui';
import { RAQIV2Metric, type TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import {
  buildChartUnitOptions,
  ingestAllRaqiV2Series,
} from '@modules/experience-analytics-shared/adapters/genericRAQIV2ChartAdapter';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import type RAQIV2ChartSpec from '@modules/experience-analytics-shared/types/RAQIV2ChartSpec';
import combineRAQIV2QueryResponses from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import type { MakeRAQIV2RequestOptions } from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';

const RequestOptions: MakeRAQIV2RequestOptions = { fetchTotalSeries: false };

/**
 * Joins that checked a saved start place in the page's date range, split by `breakdown`, and the
 * state of the chart that shows them. The chart fails if its request fails or if its Highcharts
 * modules don't load, which it reports through `onChartDependencyStatus`.
 */
const useStartPlaceJoins = (chartContext: RAQIV2ChartContext, breakdown: TRAQIV2Dimension) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const spec: RAQIV2ChartSpec = useMemo(
    () => ({
      ...chartContext,
      metric: RAQIV2Metric.StartPlaceOverrideJoins,
      breakdown: [breakdown],
      filter: [],
    }),
    [breakdown, chartContext],
  );

  const { data, isDataLoading, isResponseFailed, isUserForbidden, error } = useRAQIV2Request(
    spec,
    RequestOptions,
  );

  const { series, timestamps } = useMemo(
    () =>
      ingestAllRaqiV2Series({
        response: combineRAQIV2QueryResponses(data ?? { response: null }).response,
        spec,
        translationDependencies,
        granularity: spec.granularity,
      }),
    [data, spec, translationDependencies],
  );

  const unit = useMemo(
    () => buildChartUnitOptions(spec, translationDependencies),
    [spec, translationDependencies],
  );

  const [chartModulesFailed, setChartModulesFailed] = useState(false);
  const onChartDependencyStatus = useCallback(
    ({ status }: ChartDependencyStatus) => setChartModulesFailed(status === 'failed'),
    [],
  );

  const chartState: GenericChartState = useMemo(
    () => ({
      isDataLoading,
      isResponseFailed: isResponseFailed || chartModulesFailed,
      isUserForbidden,
      error,
    }),
    [chartModulesFailed, error, isDataLoading, isResponseFailed, isUserForbidden],
  );

  return { spec, series, timestamps, unit, chartState, onChartDependencyStatus };
};

export default useStartPlaceJoins;
