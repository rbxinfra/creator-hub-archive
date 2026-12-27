import { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import type { ChartSummaryItemSpec } from '@modules/charts-generic/charts/ChartSummaryItem';
import { SummaryValueType } from '@modules/charts-generic/charts/ChartSummaryItem';
import ChartSummaryType from '@modules/charts-generic/enums/ChartSummaryType';
import {
  getComparisonChipSpec,
  getComparisonChipTooltip,
} from '@modules/charts-generic/utils/comparisonChipUtils';
import type { AnalyticsQueryGatewayPeriodSummary } from '@modules/clients/analytics/analyticsQueryGateway';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import type { RAQIV2TranslationDependencies } from '../types/RAQIV2DimensionRenderer';
import getComparisonRange from './getComparisonRange';
import { getIsPositiveGoodFromMetricLike } from './metricLikeSemantics';

type PeriodSummaryOptions = {
  summary: AnalyticsQueryGatewayPeriodSummary | null | undefined;
  comparisonSummary: AnalyticsQueryGatewayPeriodSummary | null | undefined;
  spec: RAQIV2ChartSpec;
  translationDependencies: RAQIV2TranslationDependencies;
  showComparisonChip: boolean;
  comparisonRange?: { comparisonStartDate: Date; comparisonEndDate: Date };
};

export const applyPeriodSummaryToChartSummaries = (
  items: ChartSummaryItemSpec[],
  {
    summary,
    comparisonSummary,
    spec,
    translationDependencies,
    showComparisonChip,
    comparisonRange,
  }: PeriodSummaryOptions,
): ChartSummaryItemSpec[] => {
  if (!summary) {
    return items;
  }

  return items.map((item, index) => {
    if (
      item.summaryValueType !== SummaryValueType.Numeric ||
      item.summaryType !== ChartSummaryType.Average ||
      item.averageLabelGranularity === RAQIV2MetricGranularity.None ||
      item.correspondingBreakdowns.length !== 0
    ) {
      return item;
    }

    const { comparisonStartDate, comparisonEndDate } =
      comparisonRange ?? getComparisonRange(spec.timeSpec, spec.granularity);
    const comparisonChipSpec =
      showComparisonChip && comparisonSummary && index === 0
        ? getComparisonChipSpec({
            isPositiveGood: getIsPositiveGoodFromMetricLike(spec.metric),
            current: summary.value,
            previous: comparisonSummary.value,
            allowZeroCurrent: true,
            hasBackground: true,
            tooltip: getComparisonChipTooltip({
              locale: translationDependencies.locale,
              translate: translationDependencies.translate,
              startDate: spec.timeSpec.startTime,
              endDate: spec.timeSpec.endTime,
              comparisonStartDate,
              comparisonEndDate,
            }),
            numberContextMetadata: item.numberContextMetadata,
          })
        : undefined;

    return {
      ...item,
      value: summary.value,
      periodSummaryMethod: summary.method,
      comparisonChipSpec,
    };
  });
};
