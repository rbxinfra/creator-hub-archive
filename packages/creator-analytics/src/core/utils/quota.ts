import { ChartColor } from '@rbx/analytics-ui';
import type {
  NormalizedQuotaConfig,
  RawMetricQuotaConfig,
  TranslationDescriptor,
} from '../types/metadata';
import { AnalyticsSeverity } from '../types/protocol';

// metric_display_definition.proto Severity maps Error to red and Warning to yellow.
// Info (or an unknown future severity) leaves the chart's themed benchmarkLineColor in place.
const severityToChartColor = (severity: string | undefined): ChartColor | undefined => {
  switch (severity) {
    case AnalyticsSeverity.Error:
      return ChartColor.Red;
    case AnalyticsSeverity.Warning:
      return ChartColor.Yellow;
    case AnalyticsSeverity.Info:
    case undefined:
    default:
      return undefined;
  }
};

/**
 * Normalize the raw quota separately from metric lookup so malformed configs
 * and label/severity fallbacks can be exercised without mocking the catalog.
 * A missing config, unchartable companion, or absent metric and value means no quota.
 */
export const normalizeQuotaConfig = <
  TMetric extends string = string,
  TKey = TranslationDescriptor,
>({
  rawQuotaConfig,
  isChartableMetric,
  mapLabelKey,
}: {
  rawQuotaConfig: RawMetricQuotaConfig | undefined;
  isChartableMetric: (metric: string) => metric is TMetric;
  mapLabelKey: (label: TranslationDescriptor) => TKey | undefined;
}): NormalizedQuotaConfig<TMetric, TKey> | undefined => {
  if (!rawQuotaConfig) {
    return undefined;
  }
  if (rawQuotaConfig.metric !== undefined) {
    // Companion quotas render as spline series; a non-numeric or unknown
    // metric cannot be looked up and plotted by the chart's quota pipeline.
    if (!isChartableMetric(rawQuotaConfig.metric)) {
      return undefined;
    }
    return { type: 'Metric', metric: rawQuotaConfig.metric };
  }
  if (rawQuotaConfig.staticValue !== undefined) {
    const labelKey = rawQuotaConfig.label ? mapLabelKey(rawQuotaConfig.label) : undefined;
    const color = severityToChartColor(rawQuotaConfig.severity);
    return {
      type: 'Static',
      value: rawQuotaConfig.staticValue,
      ...(color === undefined ? {} : { color }),
      ...(labelKey === undefined ? {} : { labelKey }),
      ...(rawQuotaConfig.hideLegend ? { hideLegend: true } : {}),
    };
  }
  return undefined;
};
