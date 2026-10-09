import {
  RAQIV2MetricToSupportedGranularities,
  RAQIV2MetricGranularity,
  RAQIV2MetricValueType,
} from '@rbx/creator-hub-analytics-config';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import ChartSummaryType from '@modules/charts-generic/enums/ChartSummaryType';
import type { RAQIV2SummarySpec } from '../adapters/genericRAQIV2ChartSummaryAdapter';
import { getPeriodSummaryBaseMetricForL7 } from '../chartConfigurator/l7MetricMapping';
import getAnalyticsMetricDisplayConfig from '../constants/AnalyticsMetricDisplayConfig';
import { getUIMetricFromAtomicMetricLike, isComputedMetric } from '../types/ComputedMetric';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import { hasMetricFanoutBreakdown } from '../utils/isMetricFanoutDimension';
import usePeriodSummaryBridgeEnabled from './usePeriodSummaryBridgeEnabled';

const useChartPeriodSummaryEnabled = (spec: RAQIV2ChartSpec, summarySpec: RAQIV2SummarySpec) => {
  const { isReady, isEnabled } = usePeriodSummaryBridgeEnabled(
    spec.resource.type === ChartResourceType.Universe ? spec.resource.id : undefined,
  );
  const metric = spec.metric;
  // A pure L7-smoothed chart summarizes its base metric over the visible range.
  const atomicMetric = !isComputedMetric(metric)
    ? getUIMetricFromAtomicMetricLike(metric)
    : getPeriodSummaryBaseMetricForL7(metric);
  const displayConfig = atomicMetric ? getAnalyticsMetricDisplayConfig(atomicMetric) : undefined;
  const supportsNone =
    atomicMetric !== undefined &&
    RAQIV2MetricToSupportedGranularities[atomicMetric]?.includes(RAQIV2MetricGranularity.None);
  const isEligible =
    supportsNone &&
    displayConfig?.valueType === RAQIV2MetricValueType.Numeric &&
    !displayConfig.dataPointTransformerType &&
    spec.granularity !== RAQIV2MetricGranularity.None &&
    !hasMetricFanoutBreakdown(spec.breakdown, spec.metricVariant) &&
    summarySpec.totalSummaryTypes.some(({ type }) => type === ChartSummaryType.Average);

  return {
    isReady: isReady || !isEligible,
    isEnabled: isEnabled && isEligible,
  };
};

export default useChartPeriodSummaryEnabled;
