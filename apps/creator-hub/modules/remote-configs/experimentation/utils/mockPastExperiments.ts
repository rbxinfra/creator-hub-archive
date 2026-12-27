import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import { CustomMetricCategory } from '../types/CustomMetric';
import { CustomMetricCalculation } from '../types/CustomMetricCalculation';
import type { PastExperimentWithCustomMetrics } from '../types/PastExperimentWithCustomMetrics';

/**
 * Deterministic sample data for the "Add metric from past experiment" modal
 * while the feature is UI-only. Ids are stable literals (no `Date.now` /
 * `Math.random`) to keep tests and storybook reproducible, matching the rest of
 * the custom-metrics track. Names mirror the Figma sample experiments.
 *
 * Replaced wholesale by the real experiment query once the backend/client can
 * return custom metrics — see `usePastExperimentsWithCustomMetrics`.
 */
export const MOCK_PAST_EXPERIMENTS: PastExperimentWithCustomMetrics[] = [
  {
    id: 'exp-herb-gathering',
    name: 'Herb_gathering_experiment',
    customMetrics: [
      {
        id: 'metric-1',
        name: 'Average herbs collected',
        category: CustomMetricCategory.Custom,
        calculation: CustomMetricCalculation.AverageCustomValue,
        customEvent: 'HerbsCollected',
        filters: [{ dimension: RAQIV2Dimension.CustomField1, values: ['PowerHerb'] }],
      },
      {
        id: 'metric-2',
        name: 'Average flowers collected',
        category: CustomMetricCategory.Custom,
        calculation: CustomMetricCalculation.AverageCustomValue,
        customEvent: 'FlowersCollected',
        filters: [],
      },
      {
        id: 'metric-3',
        name: 'Herb pickup penetration',
        category: CustomMetricCategory.Custom,
        calculation: CustomMetricCalculation.CustomPenetration,
        customEvent: 'HerbsCollected',
        // Participation measures all enrolled users, so it carries no filters
        // (see `INCOMPATIBLE_FILTER_DIMENSIONS_BY_CALCULATION`).
        filters: [],
      },
    ],
  },
  {
    id: 'exp-treasure-sale',
    name: 'Treasure_sale_comparison',
    customMetrics: [
      {
        id: 'metric-1',
        name: 'Net Robux from treasure sales',
        category: CustomMetricCategory.Economy,
        calculation: CustomMetricCalculation.AverageNetCurrencyDelta,
        currency: 'Robux',
        filters: [{ dimension: RAQIV2Dimension.ItemSku, values: ['TreasureChest'] }],
      },
      {
        id: 'metric-2',
        name: 'Treasure spend per user',
        category: CustomMetricCategory.Economy,
        calculation: CustomMetricCalculation.AverageCurrencySinkDelta,
        currency: 'Gold',
        filters: [{ dimension: RAQIV2Dimension.TransactionType, values: ['Shop'] }],
      },
    ],
  },
  {
    id: 'exp-boss-battle',
    name: 'Boss_battle_retention',
    customMetrics: [
      {
        id: 'metric-1',
        name: 'Boss defeated penetration',
        category: CustomMetricCategory.Custom,
        calculation: CustomMetricCalculation.CustomPenetration,
        customEvent: 'BossDefeated',
        filters: [],
      },
    ],
  },
  {
    id: 'exp-flower-power-sink',
    name: 'Flower_power_sink',
    customMetrics: [
      {
        id: 'metric-1',
        name: 'Flower currency sink',
        category: CustomMetricCategory.Economy,
        calculation: CustomMetricCalculation.AverageCurrencySinkDelta,
        currency: 'Petals',
        filters: [],
      },
    ],
  },
  {
    id: 'exp-premium-pass',
    name: 'Bananarama_premium_pass_price',
    customMetrics: [
      {
        id: 'metric-1',
        name: 'Premium pass purchased',
        category: CustomMetricCategory.Economy,
        calculation: CustomMetricCalculation.AverageNetCurrencyDelta,
        currency: 'Robux',
        filters: [{ dimension: RAQIV2Dimension.ItemSku, values: ['PremiumPass'] }],
      },
    ],
  },
  {
    id: 'exp-new-user-funnel',
    name: 'new_user_funnel_test',
    customMetrics: [
      {
        id: 'metric-1',
        name: 'Onboarding conversion',
        category: CustomMetricCategory.Funnel,
        calculation: CustomMetricCalculation.PerUserFunnelConversion,
        funnel: 'OnboardingFunnel',
        funnelStep: 'CompletedTutorial',
        filters: [],
      },
    ],
  },
];
