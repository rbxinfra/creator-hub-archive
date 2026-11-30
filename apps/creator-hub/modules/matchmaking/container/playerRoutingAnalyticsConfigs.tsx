import { RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import type { ArbitraryComponentConfig } from '@modules/experience-analytics-shared/components/RAQIV2/layout/AnalyticsArbitraryComponent';
import JoinsByPlaceCard from '../components/PlayerRouting/JoinsByPlaceCard';
import SavedPlaceFallbackCard from '../components/PlayerRouting/SavedPlaceFallbackCard';

export const analyticsComponentConfigJoinsByPlace = {
  type: AnalyticsComponentType.NonGeneric,
  metrics: [RAQIV2Metric.StartPlaceOverrideJoins],
  renderer: {
    type: 'withChartContext',
    render: (chartContext) => <JoinsByPlaceCard chartContext={chartContext} />,
  },
} as const satisfies ArbitraryComponentConfig;

export const analyticsComponentConfigSavedPlaceFallbacks = {
  type: AnalyticsComponentType.NonGeneric,
  metrics: [RAQIV2Metric.StartPlaceOverrideJoins],
  renderer: {
    type: 'withChartContext',
    render: (chartContext) => <SavedPlaceFallbackCard chartContext={chartContext} />,
  },
} as const satisfies ArbitraryComponentConfig;
