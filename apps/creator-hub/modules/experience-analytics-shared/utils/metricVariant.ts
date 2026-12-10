import {
  configuredMetricVariantAllowedForFilterOnlyDimensions,
  getConfiguredFanoutOwnedDimension,
  getConfiguredMetricFanoutDimensionInfo,
  mergeConfiguredMetricVariantIntoBreakdown,
  supportedConfiguredMetricVariantForDimensions,
  type ConfiguredMetricFanoutDimensionInfo,
  type ConfiguredMetricVariant,
} from '@rbx/creator-analytics/configured';
import {
  buildVariantBreakdownSpec,
  deserializeMetricVariantFanout,
  getStableVariantKey as coreGetStableVariantKey,
  getVariantKind as coreGetVariantKind,
  hasCoreChartBreakdown,
  hasCoreMetricVariantFanout,
  isMetricVariantFanout,
  serializeMetricVariantFanout,
  splitCoreMetricVariantFromBreakdown,
  type MetricVariantFanout,
  type MetricVariantKind,
} from '@rbx/creator-analytics/core';
import type { RAQIV2UIPseudoDimension, TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';

export type { MetricVariantFanout, MetricVariantKind };
export type MetricVariantSingle = Extract<ConfiguredMetricVariant, { mode: 'single' }>;
export type MetricVariant = ConfiguredMetricVariant;
export type MetricFanoutDimensionInfo = ConfiguredMetricFanoutDimensionInfo;

export {
  buildVariantBreakdownSpec,
  deserializeMetricVariantFanout,
  isMetricVariantFanout,
  serializeMetricVariantFanout,
};

export const getFanoutOwnedDimension = getConfiguredFanoutOwnedDimension;

export const getStableVariantKey = (dimension: RAQIV2UIPseudoDimension, value: string): string =>
  coreGetStableVariantKey(dimension, value);

export const getVariantKind = (dimension: RAQIV2UIPseudoDimension) => coreGetVariantKind(dimension);

export const getMetricFanoutDimensionInfo = getConfiguredMetricFanoutDimensionInfo;

export const splitMetricVariantFromBreakdown = (
  explicit: MetricVariant | null | undefined,
  breakdown: readonly TRAQIV2Dimension[] | undefined,
): {
  metricVariant: MetricVariant | undefined;
  breakdown: TRAQIV2Dimension[];
} => splitCoreMetricVariantFromBreakdown(explicit, breakdown);

export const supportedMetricVariantForDimensions = supportedConfiguredMetricVariantForDimensions;

export const metricVariantAllowedForFilterOnlyDimensions =
  configuredMetricVariantAllowedForFilterOnlyDimensions;

export const mergeMetricVariantIntoBreakdown = mergeConfiguredMetricVariantIntoBreakdown;

export const hasMetricVariantFanout = (
  metricVariant: MetricVariant | null | undefined,
  breakdown?: readonly TRAQIV2Dimension[],
): boolean => hasCoreMetricVariantFanout(metricVariant, breakdown);

export const hasChartBreakdown = (
  breakdown: readonly TRAQIV2Dimension[] | undefined,
  metricVariant?: MetricVariant | null,
): boolean => hasCoreChartBreakdown(breakdown, metricVariant);
