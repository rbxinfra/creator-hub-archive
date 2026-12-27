'use memo';

import { useMemo } from 'react';
import {
  getComparisonChipSpec,
  getComparisonChipTooltip,
} from '@modules/charts-generic/utils/comparisonChipUtils';
import genericRAQIV2ChartAdapterWithComparison from '../adapters/genericRAQIV2ChartAdapterWithComparison';
import type { RAQIV2CompoundSummaryType } from '../enums/RAQIV2SummaryType';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import combineRAQIV2QueryResponses from '../utils/combineRAQIV2QueryResponses';
import getComparisonRange from '../utils/getComparisonRange';
import getFetchComparison from '../utils/getFetchComparison';
import type { MakeRAQIV2RequestOptions } from '../utils/makeRAQIV2Request';
import { getIsPositiveGoodFromMetricLike } from '../utils/metricLikeSemantics';
import useRAQIV2Request from './useRAQIV2Request';
import useRAQIV2TranslationDependencies from './useRAQIV2TranslationDependencies';

const useRAQIV2Summary = (
  spec: RAQIV2ChartSpec,
  summaryType: RAQIV2CompoundSummaryType,
  ignoreCache?: boolean,
  showComparisonChip = true,
  fetchPeriodSummary = false,
  shouldFetch = true,
) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const granularity = spec.granularity;

  const metricSummaryRequestOptions: MakeRAQIV2RequestOptions = useMemo(
    () => ({
      fetchTotalSeries: true,
      fetchComparison: getFetchComparison(showComparisonChip, granularity),
      fetchPeriodSummary,
    }),
    [fetchPeriodSummary, granularity, showComparisonChip],
  );

  const { data: raqiData, ...chartState } = useRAQIV2Request(
    spec,
    metricSummaryRequestOptions,
    ignoreCache,
    shouldFetch,
  );

  const { response, comparisonResponse, periodSummary, comparisonPeriodSummary } =
    combineRAQIV2QueryResponses(raqiData ?? { response: null });
  const { summary } = genericRAQIV2ChartAdapterWithComparison(
    {
      response,
      translationDependencies,
      granularity,
      spec,
    },
    {
      totalSummaryTypes: [summaryType],
      perBreakdownSummaryTypes: [],
      aggregatedBreakdownSummaryTypes: [],
    },
    comparisonResponse,
  );
  const periodSummaryComparisonChip = useMemo(() => {
    if (!showComparisonChip || !periodSummary || !comparisonPeriodSummary) {
      return undefined;
    }
    return getComparisonChipSpec({
      isPositiveGood: getIsPositiveGoodFromMetricLike(spec.metric),
      current: periodSummary.value,
      previous: comparisonPeriodSummary.value,
      hasBackground: true,
      tooltip: getComparisonChipTooltip({
        locale: translationDependencies.locale,
        translate: translationDependencies.translate,
        startDate: spec.timeSpec.startTime,
        endDate: spec.timeSpec.endTime,
        comparisonStartDate: getComparisonRange(spec.timeSpec, granularity).comparisonStartDate,
        comparisonEndDate: getComparisonRange(spec.timeSpec, granularity).comparisonEndDate,
      }),
    });
  }, [
    comparisonPeriodSummary,
    granularity,
    periodSummary,
    spec.metric,
    spec.timeSpec,
    showComparisonChip,
    translationDependencies.locale,
    translationDependencies.translate,
  ]);

  return useMemo(
    () => ({
      summary: summary.length ? summary[0] : null,
      periodSummary,
      comparisonPeriodSummary,
      periodSummaryComparisonChip,
      ...chartState,
    }),
    [chartState, comparisonPeriodSummary, periodSummary, periodSummaryComparisonChip, summary],
  );
};

export default useRAQIV2Summary;
