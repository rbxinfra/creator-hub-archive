import {
  formatCoreNumberWithSpec,
  generateCoreMetricNumberFormattingSpec,
  type CoreNumberContext,
  type CoreNumberFormattingSpec,
} from '../../core/formatters/numberFormatters';
import type { TranslationDescriptor, CoreChartSummaryType } from '../../core/types/metadata';
import {
  resolveMetricMetadata,
  isConfiguredNumericUIMetric,
  type ConfiguredNumericUIMetric,
} from '../resolvers/resolveMetricMetadata';

export type ConfiguredNumberFormatterArgs = {
  readonly metric: ConfiguredNumericUIMetric;
  readonly context: CoreNumberContext;
  readonly chartSummaryType?: CoreChartSummaryType;
  readonly filter?: readonly { readonly dimension: string; readonly values: readonly string[] }[];
  readonly atomicAggregationType?: string;
  readonly isLuobu?: boolean;
};

export const generateConfiguredNumberFormattingSpec = ({
  metric,
  context,
  chartSummaryType,
  filter,
  atomicAggregationType,
  isLuobu,
}: ConfiguredNumberFormatterArgs): CoreNumberFormattingSpec => {
  if (!isConfiguredNumericUIMetric(metric)) {
    throw new Error(`Metric ${String(metric)} is not a numeric metric`);
  }
  const metricMeta = resolveMetricMetadata(metric);
  if (!metricMeta) {
    throw new Error(`Unknown configured metric: ${metric}`);
  }
  return generateCoreMetricNumberFormattingSpec({
    metricMeta,
    context,
    chartSummaryType,
    filter,
    atomicAggregationType,
    isLuobu,
  });
};

export const formatConfiguredAnalyticsNumber = (
  value: number,
  args: ConfiguredNumberFormatterArgs,
  translationDependencies: {
    readonly locale: string;
    readonly translate: (descriptor: TranslationDescriptor) => string;
  },
): string =>
  formatCoreNumberWithSpec(
    value,
    generateConfiguredNumberFormattingSpec(args),
    translationDependencies,
  );
