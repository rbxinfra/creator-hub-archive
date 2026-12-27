import type { components } from '@rbx/client-analytics-custom-dashboards-api/openapi-typescript/v1Paths';

type ApiDashboardLimits =
  components['schemas']['Roblox.DeveloperAnalytics.CustomDashboards.V1Beta1.DashboardLimits'];

/** Server dashboard caps; payload and idempotency limits are enforced by the API. */
export type DashboardServerLimits = Readonly<
  Omit<ApiDashboardLimits, 'maxDocumentPayloadBytes' | 'maxIdempotencyKeyLength'>
>;

/** Parsed write permissions and limits for one universe. */
export type DashboardCapabilities = {
  readonly canCreate: boolean;
  readonly canEdit: boolean;
  readonly canPublish: boolean;
  readonly canDelete: boolean;
  readonly limits: DashboardServerLimits;
};

/** Used before the first answer and on fetch failure. */
export const DENIED_DASHBOARD_CAPABILITIES: DashboardCapabilities = {
  canCreate: false,
  canEdit: false,
  canPublish: false,
  canDelete: false,
  limits: {},
};

/**
 * Protobuf JSON omits defaults: absent actions deny writes; absent or zero
 * limits mean "not enforced." Only literal true and positive safe integers
 * survive this boundary.
 */
export function parseDashboardCapabilities(raw: unknown): DashboardCapabilities {
  if (!isRecord(raw)) {
    return DENIED_DASHBOARD_CAPABILITIES;
  }

  return {
    canCreate: raw.canCreate === true,
    canEdit: raw.canEdit === true,
    canPublish: raw.canPublish === true,
    canDelete: raw.canDelete === true,
    limits: parseDashboardServerLimits(raw.limits),
  };
}

/**
 * A record rather than an array so the compiler demands an entry for every
 * limit key; `satisfies ReadonlyArray<keyof …>` would accept a missing one.
 */
const SERVER_LIMIT_KEY_SET: Record<keyof DashboardServerLimits, true> = {
  maxDashboardsPerUniverse: true,
  maxPinnedDashboardsPerUniverse: true,
  maxSummaryCardsPerDashboard: true,
  maxChartTilesPerDashboard: true,
  maxTableMetricColumns: true,
  maxDashboardNameLength: true,
  maxDashboardDescriptionLength: true,
  maxTileTitleLength: true,
};

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- keys of a Record<K, true> are exactly K
const SERVER_LIMIT_KEYS = Object.keys(SERVER_LIMIT_KEY_SET) as Array<keyof DashboardServerLimits>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseLimit(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function parseDashboardServerLimits(raw: unknown): DashboardServerLimits {
  if (!isRecord(raw)) {
    return {};
  }

  const limits: Record<string, number> = {};
  SERVER_LIMIT_KEYS.forEach((key) => {
    const limit = parseLimit(raw[key]);
    if (limit !== undefined) {
      limits[key] = limit;
    }
  });
  return limits;
}
