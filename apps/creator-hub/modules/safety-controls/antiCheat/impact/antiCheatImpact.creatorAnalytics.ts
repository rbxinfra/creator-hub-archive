import {
  RAQIV2MetricGranularity,
  type RAQIV2Dimension,
  type TRAQIV2APIMetric,
} from '@rbx/creator-analytics/configured';
import type {
  AnalyticsQueryGatewayAPIQueryRequest,
  AnalyticsQueryGatewayAPIQueryResult,
  AnalyticsQueryGatewayClientWrapper,
} from '@modules/clients/analytics/analyticsQueryGateway';
import { ChartResourceType } from '@modules/clients/analytics/analyticsRAQIShared';
import { parseAntiCheatImpactQueryResults } from './antiCheatImpact.parser';
import type {
  AntiCheatImpactClient,
  AntiCheatImpactDay,
  AntiCheatImpactMetricBindings,
  AntiCheatImpactRequest,
} from './antiCheatImpact.types';
import { AntiCheatOperatingSystem, WEB_PLATFORM } from './antiCheatImpactOperatingSystem';

/** One query's breakdown and filter, run once per metric. */
type ImpactQuery = {
  breakdown: RAQIV2Dimension[];
  filter?: AnalyticsQueryGatewayAPIQueryRequest['filter'];
  /** Drop rows for Web players, so they're only counted under Web. */
  excludeWeb?: boolean;
};

/**
 * Reads the hardware attestation pipeline through the Creator Analytics query gateway: daily queries
 * per metric, broken down by trust level and filtered to the requested operating systems.
 *
 * Web players report their browser's host OS, so Web is filtered by platform instead, and the native
 * operating system query is broken down by platform to leave them out. Each player is counted once.
 */
export class CreatorAnalyticsAntiCheatImpactClient implements AntiCheatImpactClient {
  private readonly gateway: Pick<AnalyticsQueryGatewayClientWrapper, 'query'>;

  private readonly bindings: AntiCheatImpactMetricBindings;

  constructor(
    gateway: Pick<AnalyticsQueryGatewayClientWrapper, 'query'>,
    bindings: AntiCheatImpactMetricBindings,
  ) {
    this.gateway = gateway;
    this.bindings = bindings;
  }

  private getQueries(operatingSystems: readonly AntiCheatOperatingSystem[]): ImpactQuery[] {
    const { trustLevelDimension, operatingSystemDimension, platformDimension } = this.bindings;
    if (operatingSystems.length === 0) {
      return [{ breakdown: [trustLevelDimension] }];
    }
    const queries: ImpactQuery[] = [];
    const nativeOperatingSystems = operatingSystems.filter(
      (operatingSystem) => operatingSystem !== AntiCheatOperatingSystem.Web,
    );
    if (nativeOperatingSystems.length > 0) {
      queries.push({
        breakdown: [trustLevelDimension, platformDimension],
        filter: [{ dimension: operatingSystemDimension, values: nativeOperatingSystems }],
        excludeWeb: true,
      });
    }
    if (operatingSystems.includes(AntiCheatOperatingSystem.Web)) {
      queries.push({
        breakdown: [trustLevelDimension],
        filter: [{ dimension: platformDimension, values: [WEB_PLATFORM] }],
      });
    }
    return queries;
  }

  private withoutWeb(result: AnalyticsQueryGatewayAPIQueryResult) {
    const { platformDimension } = this.bindings;
    return (result.values ?? []).filter(
      (metricValue) =>
        !metricValue.breakdownValue?.some(
          (breakdown) =>
            breakdown.dimension === platformDimension && breakdown.value === WEB_PLATFORM,
        ),
    );
  }

  async getImpact({
    universeId,
    startDate,
    endDate,
    operatingSystems,
  }: AntiCheatImpactRequest): Promise<AntiCheatImpactDay[]> {
    const { dailyActiveUsers, robuxSpent, trustLevelDimension } = this.bindings;
    const queries = this.getQueries(operatingSystems);
    // The parser sums every row per day and trust level, so the queries' rows can be merged as is.
    const queryMetric = async (
      metric: TRAQIV2APIMetric,
    ): Promise<AnalyticsQueryGatewayAPIQueryResult> => {
      const results = await Promise.all(
        queries.map(async ({ breakdown, filter, excludeWeb }) => {
          const result = await this.gateway.query({
            resource: { type: ChartResourceType.Universe, id: universeId },
            metric,
            startTime: startDate,
            endTime: endDate,
            granularity: RAQIV2MetricGranularity.OneDay,
            breakdown,
            filter,
          });
          return excludeWeb ? this.withoutWeb(result) : (result.values ?? []);
        }),
      );
      return { values: results.flat() };
    };

    const [dau, robux] = await Promise.all([
      queryMetric(dailyActiveUsers),
      queryMetric(robuxSpent),
    ]);
    return parseAntiCheatImpactQueryResults({
      dau,
      robux,
      trustLevelDimension,
      startDate,
      endDate,
    });
  }
}
