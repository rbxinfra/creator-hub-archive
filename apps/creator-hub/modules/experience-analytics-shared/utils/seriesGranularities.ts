import {
  ConfiguredUIGranularities,
  ConfiguredUIIntervalGranularities,
  computeConfiguredAllowedGranularities,
  getConfiguredClosestAllowedGranularity,
  getConfiguredSeriesDefaultGranularity,
} from '@rbx/creator-analytics/configured';
import type { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';

export enum LegacyPageGranularity {
  Daily = 'Daily',
  Hourly = 'Hourly',
  Minutely = 'Minutely',
  ThirtyMinutely = 'ThirtyMinutely',
}

export const UIIntervalGranularities = ConfiguredUIIntervalGranularities;
export type TUIIntervalGranularity = (typeof UIIntervalGranularities)[number];
export const UIGranularities = ConfiguredUIGranularities;
export type TUIGranularity = RAQIV2MetricGranularity;

/** @deprecated Use getPageGranularityOptions or getGranularityOptionsForMetric instead (DSA-5051). */
export const getAllowedGranularities = computeConfiguredAllowedGranularities;

export const getClosestAllowedGranularity = getConfiguredClosestAllowedGranularity;

export const getSeriesDefaultGranularity = getConfiguredSeriesDefaultGranularity;
