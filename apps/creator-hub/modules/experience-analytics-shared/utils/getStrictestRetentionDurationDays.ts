import { getConfiguredStrictestRetentionDurationDays } from '@rbx/creator-analytics/configured';
import type { TRAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';

const getStrictestRetentionDurationDays = (
  metrics: readonly TRAQIV2UIMetric[],
): number | undefined => getConfiguredStrictestRetentionDurationDays(metrics);

export default getStrictestRetentionDurationDays;
