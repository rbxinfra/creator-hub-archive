import type { ReactNode } from 'react';
import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { ArbitraryComponentConfig } from '@modules/experience-analytics-shared/components/RAQIV2/layout/AnalyticsArbitraryComponent';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import type { AnalyticsSummaryCardConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedSummaryCardConfig';
import { RAQIV2SummaryCardType } from '@modules/experience-analytics-shared/constants/RAQIV2SummaryCardType';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/**
 * Summary card showing the selected-range total of an analytics metric.
 */
export const createMetricSummaryCard = (
  summaryKey: string,
  metric: TRAQIV2NumericUIMetric,
): AnalyticsSummaryCardConfig =>
  ({
    type: AnalyticsComponentType.SummaryCard,
    summaryKey,
    cardType: RAQIV2SummaryCardType.Metric,
    metric,
    summaryType: { type: RAQIV2SummaryType.Total },
    overrides: { granularity: { override: RAQIV2MetricGranularity.None } },
    label: {
      key: translationKey(`Label.Metric.${metric}`, TranslationNamespace.Analytics),
      tooltip: translationKey(`Description.${metric}`, TranslationNamespace.Analytics),
      type: 'simple',
    },
  }) as const satisfies AnalyticsSummaryCardConfig;

/**
 * Summary card whose value doesn't come from an analytics query. `render` should return a
 * `GenericSummaryCard` so it matches the analytics-backed cards around it.
 */
export const createCustomSummaryCard = (render: () => ReactNode): ArbitraryComponentConfig => ({
  type: AnalyticsComponentType.NonGeneric,
  metrics: [],
  renderer: { type: 'isolated', render },
});
