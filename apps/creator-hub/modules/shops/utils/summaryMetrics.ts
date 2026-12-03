import type { CSSProperties, ReactNode } from 'react';
import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { ArbitraryComponentConfig } from '@modules/experience-analytics-shared/components/RAQIV2/layout/AnalyticsArbitraryComponent';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import type { AnalyticsSummaryCardConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedSummaryCardConfig';
import { RAQIV2SummaryCardType } from '@modules/experience-analytics-shared/constants/RAQIV2SummaryCardType';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import type { AnalyticsComponentConfig } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import type { RAQIV2SpecialLayoutConfig } from '@modules/experience-analytics-shared/types/RAQIV2SpecialLayoutConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const SUMMARY_CARD_MIN_WIDTH = 240;
const SUMMARY_CARD_GAP = 16;

/**
 * Grid styling for summary cards that share the row equally, wrap once they'd shrink below the
 * minimum width, and never grow past a 1/`maxCardsPerRow` share of the row.
 */
export const createSummaryCardRowStyle = (
  maxCardsPerRow: number,
  style?: CSSProperties,
): CSSProperties => ({
  display: 'grid',
  // `auto-fill` keeps empty tracks, so a few cards keep the width they'd have in a full row.
  gridTemplateColumns: `repeat(auto-fill, minmax(max(min(${SUMMARY_CARD_MIN_WIDTH}px, 100%), calc((100% - ${(maxCardsPerRow - 1) * SUMMARY_CARD_GAP}px) / ${maxCardsPerRow})), 1fr))`,
  gap: `${SUMMARY_CARD_GAP}px`,
  ...style,
});

/** `RowLayout` styling with the {@link createSummaryCardRowStyle} grid. */
export const createSummaryCardRowStylingOverride = (
  maxCardsPerRow: number,
  style?: CSSProperties,
): RAQIV2SpecialLayoutConfig<AnalyticsComponentConfig>['stylingOverride'] => ({
  // The layout's default MUI `spacing` would add padding on top of the grid `gap`.
  spacing: 0,
  style: createSummaryCardRowStyle(maxCardsPerRow, style),
});

/**
 * Summary card showing the selected-range total of an analytics metric.
 */
export const createMetricSummaryCard = (
  summaryKey: string,
  metric: TRAQIV2NumericUIMetric,
  options?: { truncateLabelWithTooltip?: boolean },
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
    ...(options?.truncateLabelWithTooltip ? { truncateLabelWithTooltip: true } : {}),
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
