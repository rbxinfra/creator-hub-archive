import { RAQIV2MetricGranularity, type TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import type { AnalyticsQueryGatewayClientWrapper } from '@modules/clients/analytics/analyticsQueryGateway';
import { ChartResourceType } from '@modules/clients/analytics/analyticsRAQIShared';
import { parseAntiCheatImpactQueryResults } from './antiCheatImpact.parser';
import type {
  AntiCheatImpactClient,
  AntiCheatImpactDay,
  AntiCheatImpactMetricBindings,
  AntiCheatImpactRequest,
} from './antiCheatImpact.types';

/**
 * Reads the hardware attestation pipeline through the Creator Analytics query gateway: one daily
 * query per metric, broken down by trust level and filtered to the requested operating systems.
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

  async getImpact({
    universeId,
    startDate,
    endDate,
    operatingSystems,
  }: AntiCheatImpactRequest): Promise<AntiCheatImpactDay[]> {
    const { dailyActiveUsers, robuxSpent, trustLevelDimension, operatingSystemDimension } =
      this.bindings;
    const filter =
      operatingSystems.length > 0
        ? [{ dimension: operatingSystemDimension, values: [...operatingSystems] }]
        : undefined;
    const queryMetric = (metric: TRAQIV2APIMetric) =>
      this.gateway.query({
        resource: { type: ChartResourceType.Universe, id: universeId },
        metric,
        startTime: startDate,
        endTime: endDate,
        granularity: RAQIV2MetricGranularity.OneDay,
        breakdown: [trustLevelDimension],
        filter,
      });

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
