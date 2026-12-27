import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { CustomMetric } from '../types/CustomMetric';
import { CustomMetricCategory } from '../types/CustomMetric';
import { CustomMetricCalculation } from '../types/CustomMetricCalculation';

/**
 * Deterministic sample custom metrics for the read-only "Custom metrics" card on
 * the experiment details page, shown while the custom-metrics backend read is
 * off so the feature is demoable behind the `isExperimentationTemplatesEnabled`
 * UI flag alone. Mirrors the Figma sample (herbs / flowers participation / gold
 * spent) with stable literal ids — no `Date.now` / `Math.random` — matching the
 * rest of the custom-metrics track.
 *
 * Swapped out for the real resolved metrics once `isCustomMetricsBackendEnabled`
 * is on — see `useExperimentDetailCustomMetrics`.
 */
export const MOCK_EXPERIMENT_CUSTOM_METRICS: CustomMetric[] = [
  {
    id: 'mock-metric-herbs',
    name: 'Average herbs collected',
    category: CustomMetricCategory.Custom,
    calculation: CustomMetricCalculation.AverageCustomValue,
    customEvent: 'HerbsCollected',
    filters: [
      { dimension: RAQIV2Dimension.CustomField1, values: ['PowerHerb', 'HealthHerb'] },
      { dimension: RAQIV2Dimension.CustomField2, values: ['MeadowMap1'] },
    ],
  },
  {
    id: 'mock-metric-flowers',
    name: 'Flowers collected participation',
    category: CustomMetricCategory.Custom,
    calculation: CustomMetricCalculation.CustomPenetration,
    customEvent: 'FlowersCollected',
    filters: [
      { dimension: RAQIV2Dimension.CustomField1, values: ['MoonLily', 'CrystalRose'] },
      { dimension: RAQIV2Dimension.CustomField2, values: ['MeadowMap1'] },
    ],
  },
  {
    id: 'mock-metric-gold',
    name: 'Gold spent IAP',
    category: CustomMetricCategory.Economy,
    calculation: CustomMetricCalculation.AverageCurrencySinkDelta,
    currency: 'Gold',
    filters: [
      { dimension: RAQIV2Dimension.TransactionType, values: ['IAP'] },
      { dimension: RAQIV2Dimension.CustomField2, values: ['MeadowMap1'] },
    ],
  },
];
