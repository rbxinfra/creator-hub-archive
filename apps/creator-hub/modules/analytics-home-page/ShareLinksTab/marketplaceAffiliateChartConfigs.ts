import { RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { ChartConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { RAQIV2SummaryType } from '@modules/experience-analytics-shared/enums/RAQIV2SummaryType';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export const chartConfigMarketplaceAffiliateClicks = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Label.Metric.MarketplaceAffiliateLinkClicks',
    TranslationNamespace.Analytics,
  ),
  definitionTooltipKey: translationKey(
    'Description.MarketplaceAffiliateLinkClicks',
    TranslationNamespace.Analytics,
  ),
  metric: RAQIV2Metric.MarketplaceAffiliateLinkClicks,
  overrides: {},
  chartType: ChartType.Spline,
  overlays: [],
  summarySpec: {
    totalSummaryTypes: [{ type: RAQIV2SummaryType.Total }, { type: RAQIV2SummaryType.Average }],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  },
} as const satisfies ChartConfig;

// Unique clicks are a per-day distinct count with no HLL/theta sketch behind them, so a
// window total would sum the dailies and count a repeat visitor once per day they clicked.
// Only the daily average is offered.
export const chartConfigMarketplaceAffiliateUniqueClicks = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Label.Metric.MarketplaceAffiliateLinkUniqueClicks',
    TranslationNamespace.Analytics,
  ),
  definitionTooltipKey: translationKey(
    'Description.MarketplaceAffiliateLinkUniqueClicks',
    TranslationNamespace.Analytics,
  ),
  metric: RAQIV2Metric.MarketplaceAffiliateLinkUniqueClicks,
  overrides: {},
  chartType: ChartType.Spline,
  overlays: [],
  summarySpec: {
    totalSummaryTypes: [{ type: RAQIV2SummaryType.Average }],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  },
} as const satisfies ChartConfig;

export const chartConfigMarketplaceAffiliateAttributedPurchases = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Label.Metric.MarketplaceAffiliateLinkAttributedPurchases',
    TranslationNamespace.Analytics,
  ),
  definitionTooltipKey: translationKey(
    'Description.MarketplaceAffiliateLinkAttributedPurchases',
    TranslationNamespace.Analytics,
  ),
  metric: RAQIV2Metric.MarketplaceAffiliateLinkAttributedPurchases,
  overrides: {},
  chartType: ChartType.Spline,
  overlays: [],
  summarySpec: {
    totalSummaryTypes: [{ type: RAQIV2SummaryType.Total }, { type: RAQIV2SummaryType.Average }],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  },
} as const satisfies ChartConfig;

// Conversion rate is a ratio, so summing daily values is meaningless; only the average is offered.
export const chartConfigMarketplaceAffiliateConversionRate = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Label.Metric.MarketplaceAffiliateLinkConversionRate',
    TranslationNamespace.Analytics,
  ),
  definitionTooltipKey: translationKey(
    'Description.MarketplaceAffiliateLinkConversionRate',
    TranslationNamespace.Analytics,
  ),
  metric: RAQIV2Metric.MarketplaceAffiliateLinkConversionRate,
  overrides: {},
  chartType: ChartType.Spline,
  overlays: [],
  summarySpec: {
    totalSummaryTypes: [{ type: RAQIV2SummaryType.Average }],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  },
} as const satisfies ChartConfig;

export const chartConfigMarketplaceAffiliateAttributedSpend = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Label.Metric.MarketplaceAffiliateLinkAttributedSpendRobux',
    TranslationNamespace.Analytics,
  ),
  definitionTooltipKey: translationKey(
    'Description.MarketplaceAffiliateLinkAttributedSpendRobux',
    TranslationNamespace.Analytics,
  ),
  metric: RAQIV2Metric.MarketplaceAffiliateLinkAttributedSpendRobux,
  overrides: {},
  chartType: ChartType.Spline,
  overlays: [],
  summarySpec: {
    totalSummaryTypes: [{ type: RAQIV2SummaryType.Total }, { type: RAQIV2SummaryType.Average }],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  },
} as const satisfies ChartConfig;

export const chartConfigMarketplaceAffiliateEstimatedPayout = {
  type: AnalyticsComponentType.Chart,
  titleKey: translationKey(
    'Label.Metric.MarketplaceAffiliateLinkEstimatedPayoutRobux',
    TranslationNamespace.Analytics,
  ),
  definitionTooltipKey: translationKey(
    'Description.MarketplaceAffiliateLinkEstimatedPayoutRobux',
    TranslationNamespace.Analytics,
  ),
  metric: RAQIV2Metric.MarketplaceAffiliateLinkEstimatedPayoutRobux,
  overrides: {},
  chartType: ChartType.Spline,
  overlays: [],
  summarySpec: {
    totalSummaryTypes: [{ type: RAQIV2SummaryType.Total }, { type: RAQIV2SummaryType.Average }],
    perBreakdownSummaryTypes: [],
    aggregatedBreakdownSummaryTypes: [],
  },
} as const satisfies ChartConfig;
