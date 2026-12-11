import {
  formatCoreNumberWithSpec,
  generateCoreMetricNumberFormattingSpec,
  type CoreNumberContext,
  type CoreNumberFormattingSpec,
} from '../../core/formatters/numberFormatters';
import type { TranslationDescriptor, CoreChartSummaryType } from '../../core/types/metadata';
import {
  resolveConfiguredNumericMetricMetadata,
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
  const metricMeta = resolveConfiguredNumericMetricMetadata(metric);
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
