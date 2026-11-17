import { RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import type { AntiCheatImpactMetricBindings } from './antiCheatImpact.types';

/** The Creator Analytics metrics defined over the `HardwareAttestationTrust` cube. */
export const ANTI_CHEAT_IMPACT_METRIC_BINDINGS: AntiCheatImpactMetricBindings = {
  dailyActiveUsers: RAQIV2Metric.DeviceTrustDailyActiveUsers,
  robuxSpent: RAQIV2Metric.DeviceTrustRobuxSpentLast28Days,
  trustLevelDimension: RAQIV2Dimension.DeviceTrustLevel,
  operatingSystemDimension: RAQIV2Dimension.OperatingSystem,
  platformDimension: RAQIV2Dimension.Platform,
};
