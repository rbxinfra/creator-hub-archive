import { MAX_TABLE_METRIC_COLUMNS } from '@modules/experience-analytics-shared/components/RAQIV2/table/AnalyticsTableMetricColumn';
import type { DashboardServerLimits } from './dashboardCapabilities';
import type { DashboardCapabilities } from './dashboardCapabilities';

/** Hub-owned caps; server-enforced rules belong in DashboardServerLimits. */
export const DASHBOARD_PRESENTATION_LIMITS = {
  /**
   * Rollout cap, not a rendering budget: the manage table paginates, but the
   * Hub still eager-loads every dashboard through the root list for the pin
   * and create counts. Holds creation at the pre-capabilities number until
   * product decides to follow the server's cap (default 100).
   */
  maxDashboardsPerUniverse: 16,
  /** Grid height budget for the summary-card strip above the chart rows. */
  maxSummaryCardsPerDashboard: 6,
  /** Chart tiles are the expensive render; more than this makes the canvas crawl. */
  maxChartTilesPerDashboard: 12,
  /**
   * The shared table configurator and renderer, also used by Explore Mode,
   * support at most this many columns.
   */
  maxTableMetricColumns: MAX_TABLE_METRIC_COLUMNS,
} as const satisfies DashboardServerLimits;

/** Length-1 row = full-width; length-2 row = two half-width tiles. */
export const MAX_TILES_PER_ROW = 2 as const;

/** Fallback when no server limits are known; server values take precedence. */
export const CONSERVATIVE_DASHBOARD_LIMITS = {
  maxDashboardsPerUniverse: DASHBOARD_PRESENTATION_LIMITS.maxDashboardsPerUniverse,
  maxPinnedDashboardsPerUniverse: 5,
  maxSummaryCardsPerDashboard: DASHBOARD_PRESENTATION_LIMITS.maxSummaryCardsPerDashboard,
  maxChartTilesPerDashboard: DASHBOARD_PRESENTATION_LIMITS.maxChartTilesPerDashboard,
  maxTableMetricColumns: 8,
  maxDashboardNameLength: 80,
  maxDashboardDescriptionLength: 280,
  maxTileTitleLength: 80,
} as const satisfies Required<DashboardServerLimits>;

/** Resolved caps to enforce in the UI. Every field is a concrete number. */
export type EffectiveDashboardLimits = Required<DashboardServerLimits>;

/** Hybrid copies have no server dashboard-count quota. Other caps still apply. */
export function resolveHybridDashboardLimits(
  capabilities?: DashboardCapabilities,
): EffectiveDashboardLimits {
  return {
    ...resolveEffectiveDashboardLimits(capabilities?.limits ?? {}),
    maxDashboardsPerUniverse: Number.POSITIVE_INFINITY,
  };
}

/** Use the smaller server/presentation cap; absent server caps use the fallback. */
export function resolveEffectiveDashboardLimits(
  serverLimits: DashboardServerLimits,
): EffectiveDashboardLimits {
  return {
    maxDashboardsPerUniverse: resolveLimit(
      'maxDashboardsPerUniverse',
      serverLimits.maxDashboardsPerUniverse,
    ),
    maxPinnedDashboardsPerUniverse: resolveLimit(
      'maxPinnedDashboardsPerUniverse',
      serverLimits.maxPinnedDashboardsPerUniverse,
    ),
    maxSummaryCardsPerDashboard: resolveLimit(
      'maxSummaryCardsPerDashboard',
      serverLimits.maxSummaryCardsPerDashboard,
    ),
    maxChartTilesPerDashboard: resolveLimit(
      'maxChartTilesPerDashboard',
      serverLimits.maxChartTilesPerDashboard,
    ),
    maxTableMetricColumns: resolveLimit(
      'maxTableMetricColumns',
      serverLimits.maxTableMetricColumns,
    ),
    maxDashboardNameLength: resolveLimit(
      'maxDashboardNameLength',
      serverLimits.maxDashboardNameLength,
    ),
    maxDashboardDescriptionLength: resolveLimit(
      'maxDashboardDescriptionLength',
      serverLimits.maxDashboardDescriptionLength,
    ),
    maxTileTitleLength: resolveLimit('maxTileTitleLength', serverLimits.maxTileTitleLength),
  };
}

const PRESENTATION_LIMITS_BY_KEY: Partial<Record<keyof EffectiveDashboardLimits, number>> =
  DASHBOARD_PRESENTATION_LIMITS;

function resolveLimit(
  key: keyof EffectiveDashboardLimits,
  serverLimit: number | undefined,
): number {
  if (serverLimit === undefined) {
    return CONSERVATIVE_DASHBOARD_LIMITS[key];
  }
  return Math.min(serverLimit, PRESENTATION_LIMITS_BY_KEY[key] ?? serverLimit);
}
