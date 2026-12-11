import React, { createContext, type FC, type ReactNode, useContext, useMemo } from 'react';
import type { ChartStyleMode, SelectionCallback } from '@rbx/analytics-ui';
import { AnalyticsSummaryCardByType } from '../../core/cards/AnalyticsSummaryCard';
import type { CoreQueryFilter } from '../../core/client/gatewayClient';
import { useAnalyticsHost } from '../../core/host/AnalyticsHostProvider';
import { CoreChartSummaryType, type DimensionMetadata } from '../../core/types/metadata';
import { isConfiguredSupportedBreakdownDimension } from '../controls/configuredControls';
import { resolveDimensionMetadata } from '../resolvers/resolveDimensionMetadata';
import { resolveConfiguredNumericMetricMetadata } from '../resolvers/resolveMetricMetadata';
import {
  computeConfiguredSpecOverride,
  type ConfiguredChartContext,
  type ConfiguredContextFilter,
  type ConfiguredSummaryCardFallbackConfig,
} from '../types/configuredComponentTypes';

const toCoreFilters = (
  filters: readonly ConfiguredContextFilter[] | undefined,
): CoreQueryFilter[] | undefined =>
  filters?.map((f) => ({
    dimension: f.dimension,
    values: [...f.values],
    operation: f.operation,
  }));

const resolveDimensionMap = (
  supportedDimensions: readonly string[],
  extraDimensions: readonly string[] = [],
): Readonly<Record<string, DimensionMetadata>> => {
  const map: Record<string, DimensionMetadata> = {};
  for (const dim of [...supportedDimensions, ...extraDimensions]) {
    if (!isConfiguredSupportedBreakdownDimension(dim)) {
      continue;
    }
    const resolved = resolveDimensionMetadata(dim);
    if (resolved) {
      map[dim] = resolved;
    }
  }
  return map;
};

const defaultSummary = { type: CoreChartSummaryType.Average } as const;

export const AnalyticsConfigSummaryCard: FC<{
  readonly config: ConfiguredSummaryCardFallbackConfig;
  readonly chartContext: ConfiguredChartContext;
}> = ({ config, chartContext }) => {
  const host = useAnalyticsHost();
  const metricMeta = useMemo(
    () => resolveConfiguredNumericMetricMetadata(config.metric),
    [config.metric],
  );
  const effectiveContext = useMemo(
    () => computeConfiguredSpecOverride(chartContext, config.overrides),
    [chartContext, config.overrides],
  );
  const coreFilters = useMemo(
    () => toCoreFilters(effectiveContext.filter),
    [effectiveContext.filter],
  );
  const dimensionMetaById = useMemo(
    () =>
      resolveDimensionMap(metricMeta.supportedDimensions, [
        ...(config.cardType === 'Item' ? [config.itemDimension] : []),
        ...(config.cardType === 'TopBreakdown' ? [config.breakdownDimension] : []),
      ]),
    [config, metricMeta.supportedDimensions],
  );

  const labelKey = typeof config.label === 'string' ? undefined : config.label;
  const tooltipKey = config.tooltip;
  const labelOverride =
    typeof config.label === 'string'
      ? config.label
      : labelKey
        ? host.translate(labelKey)
        : undefined;
  const tooltipOverride = tooltipKey ? host.translate(tooltipKey) : undefined;

  const variant =
    config.cardType === 'Item'
      ? {
          cardType: 'Item' as const,
          itemDimensionId: config.itemDimension,
          getItemMetadata: config.getItemMetadata,
          summaryType: config.summaryType ?? defaultSummary,
        }
      : config.cardType === 'TopBreakdown'
        ? { cardType: 'TopBreakdown' as const, breakdownDimensionId: config.breakdownDimension }
        : {
            cardType: 'Metric' as const,
            summaryType: config.summaryType ?? defaultSummary,
            truncateLabelWithTooltip: config.truncateLabelWithTooltip,
            showComparisonChip: config.showComparisonChip,
            unavailableValue: config.unavailableValue,
          };
  return (
    <AnalyticsSummaryCardByType
      {...variant}
      resource={effectiveContext.resource}
      metricMeta={metricMeta}
      dimensionMetaById={dimensionMetaById}
      timeSpec={effectiveContext.timeSpec}
      granularity={effectiveContext.granularity}
      filter={coreFilters}
      limit={effectiveContext.limit}
      fullWidth={config.fullWidth}
      labelOverride={labelOverride}
      tooltipOverride={tooltipOverride}
    />
  );
};

/** Bind the provider and its consumers to the same host's config union. The host
 * owns its discriminants, React keys and any deferred request boundaries. */
export function createConfiguredAnalyticsComponents<
  TLeaf,
  TNode,
  TContext,
  TPolicy,
  TLocation,
  TLayout,
>() {
  type Common = {
    readonly chartContext: TContext;
    readonly onSelectChartRegion: SelectionCallback<number> | null;
    readonly chartUpdatePolicy?: TPolicy;
  };
  type LeafProps = Common & {
    readonly config: TLeaf;
    readonly chartStyleMode?: ChartStyleMode;
    readonly chartControl?: React.JSX.Element | null;
    readonly breakdownSummaryFilterOverride?: Readonly<Record<string, readonly string[]>>;
    readonly chartLocation?: TLocation;
  };
  type NodeProps = Common & { readonly component: TNode; readonly layout?: TLayout };
  type Renderers = {
    readonly renderComponent: (props: LeafProps) => ReactNode;
    readonly renderLayout: (props: NodeProps) => ReactNode;
  };
  const Context = createContext<Renderers | null>(null);
  const useRenderers = () => {
    const renderers = useContext(Context);
    if (!renderers) {
      throw new Error('Configured analytics components require their host renderer provider.');
    }
    return renderers;
  };
  const AnalyticsComponent = (props: LeafProps) => useRenderers().renderComponent(props);
  const AnalyticsConfigurableComponent = (props: NodeProps) => useRenderers().renderLayout(props);
  return { RendererProvider: Context.Provider, AnalyticsComponent, AnalyticsConfigurableComponent };
}
