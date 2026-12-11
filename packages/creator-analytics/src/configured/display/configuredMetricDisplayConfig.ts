import {
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricDisplayConfig,
  RAQIV2MetricGranularity,
  RAQIV2MetricUnit,
  RAQIV2MetricValueType,
  RAQIV2UIMetric,
  type TRAQIV2Metric,
  type TRAQIV2MetricDisplayConfig,
} from '@rbx/creator-hub-analytics-config';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  AnalyticsSpecialNumberFormatting,
  CoreChartSummaryType,
  NumericDataPointTransformerType,
  type CoreCompoundSingleMetricSummaryType,
  type TranslationDescriptor,
} from '../../core/types/metadata';
import type { ConfiguredSpecOverride } from '../types/configuredComponentTypes';

const AVATAR_ANALYTICS_NAMESPACE = 'CreatorDashboard.AvatarAnalytics';
const MATCHMAKING_NAMESPACE = 'CreatorDashboard.CustomMatchmaking';

const tKey = (
  key: string,
  namespace: string = ANALYTICS_TRANSLATION_NAMESPACE,
): TranslationDescriptor => ({
  key,
  namespace,
});

const tKeyNoNs = (key: string): TranslationDescriptor => ({ key });

export const ConfiguredCellBackgroundType = {
  ValueOpacityFill: 'valueOpacityFill',
  ValuePercentageWidthFill: 'valuePercentageWidthFill',
} as const;
export type ConfiguredCellBackgroundType =
  (typeof ConfiguredCellBackgroundType)[keyof typeof ConfiguredCellBackgroundType];

export const ConfiguredTableCellBackgroundColor = {
  Positive: 'Positive',
  Negative: 'Negative',
  Progression: 'Progression',
  Highlight: 'Highlight',
} as const;
export type ConfiguredTableCellBackgroundColor =
  (typeof ConfiguredTableCellBackgroundColor)[keyof typeof ConfiguredTableCellBackgroundColor];

export const ConfiguredExploreChartType = {
  Spline: 'spline',
  Area: 'area',
  Column: 'column',
  Map: 'map',
  Bar: 'bar',
  Pie: 'pie',
  DurationSpline: 'duration_spline',
  DurationArea: 'duration_area',
  MultipleMetricSpline: 'multiple_metric_spline',
  Table: 'Table',
} as const;
export type ConfiguredExploreChartType =
  (typeof ConfiguredExploreChartType)[keyof typeof ConfiguredExploreChartType];

export const ConfiguredMetricValueRendererType = {
  WinningSegments: 'WinningSegments',
} as const;
export type ConfiguredMetricValueRendererType =
  (typeof ConfiguredMetricValueRendererType)[keyof typeof ConfiguredMetricValueRendererType];

export type ConfiguredColumnDisplayOverrides = {
  readonly titleKey?: TranslationDescriptor;
  readonly tooltipKey?: TranslationDescriptor;
  readonly cellBackground?: {
    readonly type: ConfiguredCellBackgroundType;
    readonly color: ConfiguredTableCellBackgroundColor;
  };
  readonly widthWeight?: number;
  readonly columnAlignment?: 'inherit' | 'left' | 'center' | 'right' | 'justify';
};

export type ConfiguredExploreSpecOverride = Pick<
  ConfiguredSpecOverride,
  'breakdown' | 'granularity' | 'benchmarkPercentiles'
>;

export type ConfiguredSummaryCompoundItem =
  | CoreCompoundSingleMetricSummaryType
  | { readonly type: typeof CoreChartSummaryType.QuotaPercentageUsage };

type BaseConfiguredMetricDisplayConfig = {
  // TODO(gperkins@2026-03-30): Move defaultTotalSummaryTypes into display.yml.
  readonly defaultTotalSummaryTypes?: readonly ConfiguredSummaryCompoundItem[];
  readonly columnDisplayConfigOverrides?: ConfiguredColumnDisplayOverrides;
  readonly exploreModeChartType?: ConfiguredExploreChartType;
  readonly exploreModeSpecOverride?: ConfiguredExploreSpecOverride;
  readonly specialNumberFormatting?: AnalyticsSpecialNumberFormatting;
  /** Values are production telemetry parameters. Check existing events before renaming.
   * Defaults to the UI metric value (e.g. DailyRevenue overrides it to 'Robux'). */
  readonly loggingMetricOverride?: string;
};

export type ConfiguredNumericMetricDisplayOverride = BaseConfiguredMetricDisplayConfig & {
  readonly dataPointTransformerType?: NumericDataPointTransformerType;
  readonly totalSeriesNameOverride?: TranslationDescriptor;
};

export type ConfiguredNonNumericMetricDisplayOverride = BaseConfiguredMetricDisplayConfig & {
  readonly rendererType?: ConfiguredMetricValueRendererType;
  readonly valueTranslationKeys?: Readonly<
    Record<string, { readonly name: TranslationDescriptor }>
  >;
};

export type ConfiguredMetricDisplayConfig = TRAQIV2MetricDisplayConfig &
  (
    | (ConfiguredNonNumericMetricDisplayOverride & {
        readonly valueType: RAQIV2MetricValueType.String | RAQIV2MetricValueType.StringArray;
      })
    | (ConfiguredNumericMetricDisplayOverride & {
        readonly valueType: RAQIV2MetricValueType.Numeric;
      })
  );

/** Benchmark band from the 10th percentile to the 50th. */
export const p10AndP50BenchmarkPercentiles: [number, number] = [10, 50];

const DEFAULT_BASE_METRIC_DISPLAY_CONFIG: BaseConfiguredMetricDisplayConfig = {
  defaultTotalSummaryTypes: [{ type: CoreChartSummaryType.Average }],
};

const TOTAL_SUMMATION_SUMMARY: readonly ConfiguredSummaryCompoundItem[] = [
  { type: CoreChartSummaryType.Total },
];
const LAST_VALUE_SUMMARY: readonly ConfiguredSummaryCompoundItem[] = [
  { type: CoreChartSummaryType.LastValue },
];
const AVERAGE_AND_TOTAL_SUMMARY: readonly ConfiguredSummaryCompoundItem[] = [
  { type: CoreChartSummaryType.Average },
  { type: CoreChartSummaryType.Total },
];
const QUOTA_PERCENTAGE_SUMMARY: readonly ConfiguredSummaryCompoundItem[] = [
  { type: CoreChartSummaryType.QuotaPercentageUsage },
];
const SESSIONS_ENDED_BUCKET_SECONDS = 300;
const SECONDS_PER_MINUTE = 60;
const COMPLETION_RATE_WIDTH_WEIGHT = 40;

// Applied after catalog defaults: playback seconds are shown as hours, bandwidth bytes as KB
// (paired with the matching ScaleBack data point transformer).
export const CONFIGURED_METRIC_UNIT_DISPLAY_OVERRIDE: Readonly<
  Partial<
    Record<TRAQIV2Metric, { readonly unit: RAQIV2MetricUnit; readonly decimalPrecision: number }>
  >
> = {
  [RAQIV2Metric.VideoServiceExclusivePlaybackSeconds]: {
    unit: RAQIV2MetricUnit.Hours,
    decimalPrecision: 1,
  },
  [RAQIV2Metric.BandwidthTotalRecvMaxBytes]: {
    unit: RAQIV2MetricUnit.Kilobytes,
    decimalPrecision: 1,
  },
  [RAQIV2Metric.BandwidthTotalSendMaxBytes]: {
    unit: RAQIV2MetricUnit.Kilobytes,
    decimalPrecision: 1,
  },
};

export const CONFIGURED_NUMERIC_METRIC_DISPLAY_OVERRIDES: Readonly<
  Partial<Record<TRAQIV2Metric, ConfiguredNumericMetricDisplayOverride>>
> = {
  [RAQIV2Metric.CreatorRewardsAverageRobuxBookingsPerSpender]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.CreatorRewardsAverageRobuxBookingsPerSpender'),
    },
  },
  [RAQIV2Metric.CreatorRewardsLifetimeEstimatedAffiliatePayoutRobux]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.CreatorRewardsLifetimeEstimatedAffiliatePayoutRobux'),
    },
  },
  [RAQIV2Metric.CreatorRewardsLifetimeQualifiedReactivations]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.CreatorRewardsLifetimeQualifiedReactivations'),
    },
  },
  [RAQIV2Metric.CreatorRewardsLifetimeQualifiedSignups]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.CreatorRewardsLifetimeQualifiedSignups'),
    },
  },
  [RAQIV2Metric.CreatorRewardsLifetimeQualifiedSpenders]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.CreatorRewardsLifetimeQualifiedSpenders'),
    },
  },
  [RAQIV2Metric.CommunityAnnouncementEventCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityAnnouncementUniqueUsers]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityAnnouncementNotificationCTR]: {
    defaultTotalSummaryTypes: LAST_VALUE_SUMMARY,
  },
  [RAQIV2Metric.EconomyTransactionAmount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    exploreModeChartType: ConfiguredExploreChartType.Column,
    specialNumberFormatting: AnalyticsSpecialNumberFormatting.InExperienceCurrency,
  },
  [RAQIV2Metric.EconomyTransactionAmountSinks]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    exploreModeChartType: ConfiguredExploreChartType.Column,
    specialNumberFormatting: AnalyticsSpecialNumberFormatting.InExperienceCurrency,
  },
  [RAQIV2Metric.EconomyTransactionCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    exploreModeChartType: ConfiguredExploreChartType.Column,
  },
  [RAQIV2Metric.EconomyAverageWalletBalance]: {
    exploreModeChartType: ConfiguredExploreChartType.Spline,
    specialNumberFormatting: AnalyticsSpecialNumberFormatting.InExperienceCurrency,
  },
  [RAQIV2Metric.FunnelStepCompletionRate]: {
    columnDisplayConfigOverrides: {
      cellBackground: {
        type: ConfiguredCellBackgroundType.ValueOpacityFill,
        color: ConfiguredTableCellBackgroundColor.Positive,
      },
    },
  },
  [RAQIV2Metric.FunnelUserStepCompletionRate]: {
    columnDisplayConfigOverrides: {
      cellBackground: {
        type: ConfiguredCellBackgroundType.ValueOpacityFill,
        color: ConfiguredTableCellBackgroundColor.Positive,
      },
    },
  },
  [RAQIV2Metric.FunnelStepChurnRate]: {
    columnDisplayConfigOverrides: {
      cellBackground: {
        type: ConfiguredCellBackgroundType.ValueOpacityFill,
        color: ConfiguredTableCellBackgroundColor.Negative,
      },
    },
  },
  [RAQIV2Metric.FunnelUserChurnRate]: {
    columnDisplayConfigOverrides: {
      cellBackground: {
        type: ConfiguredCellBackgroundType.ValueOpacityFill,
        color: ConfiguredTableCellBackgroundColor.Negative,
      },
    },
  },
  [RAQIV2Metric.FunnelStepOverallCompletionRate]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      cellBackground: {
        type: ConfiguredCellBackgroundType.ValuePercentageWidthFill,
        color: ConfiguredTableCellBackgroundColor.Progression,
      },
      widthWeight: COMPLETION_RATE_WIDTH_WEIGHT,
    },
  },
  [RAQIV2Metric.FunnelUserOverallCompletionRate]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      cellBackground: {
        type: ConfiguredCellBackgroundType.ValuePercentageWidthFill,
        color: ConfiguredTableCellBackgroundColor.Progression,
      },
      widthWeight: COMPLETION_RATE_WIDTH_WEIGHT,
    },
  },
  [RAQIV2Metric.FunnelUserTotalCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.FunnelStepTotalCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.JourneyTotalUsers]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.JourneyCompletionUsers]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.JourneyEntryTransitions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.JourneyLastStageTransitions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.JourneyStageUserCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.JourneyStageTransitionCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.JourneyNodeUserCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyNodeUserCount'),
    },
  },
  [RAQIV2Metric.JourneyNodeUserChurnCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyNodeUserChurnCount'),
    },
  },
  [RAQIV2Metric.JourneyNodeUserChurnRate]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyNodeUserChurnRate'),
    },
  },
  [RAQIV2Metric.JourneyNodeTransitionCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyNodeTransitionCount'),
    },
  },
  [RAQIV2Metric.JourneyNodeTransitionChurnCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyNodeTransitionChurnCount'),
    },
  },
  [RAQIV2Metric.JourneyNodeTransitionChurnRate]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyNodeTransitionChurnRate'),
    },
  },
  [RAQIV2Metric.JourneyUserPctOfSource]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyUserPctOfSource'),
    },
  },
  [RAQIV2Metric.JourneyUserPctOfStart]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyUserPctOfStart'),
    },
  },
  [RAQIV2Metric.JourneyTransitionPctOfSource]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyTransitionPctOfSource'),
    },
  },
  [RAQIV2Metric.JourneyTransitionPctOfStart]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.JourneyTransitionPctOfStart'),
    },
  },
  [RAQIV2Metric.UniqueUsersWithPlaySessions]: {
    defaultTotalSummaryTypes: AVERAGE_AND_TOTAL_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.UsersWithPlays'),
    },
  },
  [RAQIV2Metric.UniqueUsersWithImpressions]: {
    defaultTotalSummaryTypes: AVERAGE_AND_TOTAL_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.UsersWithImpressions'),
      tooltipKey: tKeyNoNs('Description.Table.UsersWithImpressions'),
    },
  },
  [RAQIV2Metric.EndToEndCVR]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.ConversionRate'),
      tooltipKey: tKeyNoNs('Description.Table.ConversionRate'),
    },
  },
  [RAQIV2Metric.QualifiedUniqueUsersWithPlaySessions]: {
    defaultTotalSummaryTypes: AVERAGE_AND_TOTAL_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.QualifiedUsersWithPlays'),
      tooltipKey: tKeyNoNs('Description.Table.QualifiedUsersWithPlays'),
    },
  },
  [RAQIV2Metric.QualifiedEndToEndCVR]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.QualifiedPTR'),
      tooltipKey: tKeyNoNs('Description.Table.QualifiedPTR'),
    },
  },
  [RAQIV2Metric.ErrorCount]: {
    columnDisplayConfigOverrides: {
      columnAlignment: 'left',
    },
  },
  [RAQIV2Metric.ComputeEfficiency]: {
    dataPointTransformerType: NumericDataPointTransformerType.ScaleBackBy100,
  },
  [RAQIV2Metric.Attribution1DPayerConversionRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PayerConversion1D'),
      tooltipKey: tKeyNoNs('Description.Table.PayerConversion1D'),
    },
  },
  [RAQIV2Metric.Attribution1DPlaytimePerUserInMinutes]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PlaytimePerUser1D'),
      tooltipKey: tKeyNoNs('Description.Table.PlaytimePerUser1D'),
    },
  },
  [RAQIV2Metric.Attribution1DRobuxPerUser]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.RevenuePerUser1D'),
      tooltipKey: tKeyNoNs('Description.Table.RevenuePerUser1D'),
    },
  },
  [RAQIV2Metric.Attribution30DPayerConversionRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PayerConversion30D'),
      tooltipKey: tKeyNoNs('Description.Table.PayerConversion30D'),
    },
  },
  [RAQIV2Metric.Attribution30DPlaytimePerUserInMinutes]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PlaytimePerUser30D'),
      tooltipKey: tKeyNoNs('Description.Table.PlaytimePerUser30D'),
    },
  },
  [RAQIV2Metric.Attribution30DRobuxPerUser]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.RevenuePerUser30D'),
      tooltipKey: tKeyNoNs('Description.Table.RevenuePerUser30D'),
    },
  },
  [RAQIV2Metric.Attribution7DPayerConversionRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PayerConversion7D'),
      tooltipKey: tKeyNoNs('Description.Table.PayerConversion7D'),
    },
  },
  [RAQIV2Metric.Attribution7DPlaytimePerUserInMinutes]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PlaytimePerUser7D'),
      tooltipKey: tKeyNoNs('Description.Table.PlaytimePerUser7D'),
    },
  },
  [RAQIV2Metric.Attribution7DRobuxPerUser]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.RevenuePerUser7D'),
      tooltipKey: tKeyNoNs('Description.Table.RevenuePerUser7D'),
    },
  },
  [RAQIV2Metric.AttributionD1RetentionRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.D1Retention'),
      tooltipKey: tKeyNoNs('Description.Table.D1Retention'),
    },
  },
  [RAQIV2Metric.AttributionD30RetentionRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.D30Retention'),
      tooltipKey: tKeyNoNs('Description.Table.D30Retention'),
    },
  },
  [RAQIV2Metric.AttributionD7RetentionRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.D7Retention'),
      tooltipKey: tKeyNoNs('Description.Table.D7Retention'),
    },
  },
  [RAQIV2Metric.UniqueUsersWithClicks]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.UsersWithDetailPageVisits'),
      tooltipKey: tKeyNoNs('Description.Table.UsersWithDetailPageVisits'),
    },
  },
  [RAQIV2Metric.ImpressionCVR]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.UsersImpressionCTR'),
      tooltipKey: tKeyNoNs('Description.Table.UsersImpressionCTR'),
    },
  },
  [RAQIV2Metric.ClickCVR]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.UsersDetailPageCTR'),
      tooltipKey: tKeyNoNs('Description.Table.UsersDetailPageCTR'),
    },
  },
  [RAQIV2Metric.DailyRevenue]: {
    defaultTotalSummaryTypes: AVERAGE_AND_TOTAL_SUMMARY,
    loggingMetricOverride: 'Robux',
  },
  [RAQIV2Metric.ItemMonetizationRevenue]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemMonetizationSales]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.AverageSessionLengthMinutes]: {
    loggingMetricOverride: 'AveragePlayTime',
  },
  [RAQIV2Metric.AveragePlayTimeMinutesPerDAU]: {
    loggingMetricOverride: 'AveragePlayTime',
  },
  [RAQIV2Metric.ThumbnailImpressions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ThumbnailQualifiedPlays]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.TotalSessionsEndedInBucket]: {
    defaultTotalSummaryTypes: [
      {
        type: CoreChartSummaryType.SinglePoint,
        selectedXValue: SESSIONS_ENDED_BUCKET_SECONDS,
        specificLabel: {
          descriptor: tKey('Label.PercentageInSummary'),
          arguments: {
            minute: Math.floor(SESSIONS_ENDED_BUCKET_SECONDS / SECONDS_PER_MINUTE).toString(),
          },
        },
      },
    ],
    dataPointTransformerType: NumericDataPointTransformerType.PercentageOfFirstPoint,
    exploreModeChartType: ConfiguredExploreChartType.DurationSpline,
    exploreModeSpecOverride: {
      breakdown: {
        intersect: [RAQIV2Dimension.SessionTimeBucket],
      },
      granularity: {
        override: RAQIV2MetricGranularity.None,
      },
    },
    totalSeriesNameOverride: tKey('Label.PlayersPercentage'),
  },
  [RAQIV2Metric.RFYDuration0To60]: {
    exploreModeSpecOverride: {
      benchmarkPercentiles: { override: p10AndP50BenchmarkPercentiles },
    },
  },
  [RAQIV2Metric.RFYDuration61To180]: {
    exploreModeSpecOverride: {
      benchmarkPercentiles: { override: p10AndP50BenchmarkPercentiles },
    },
  },
  [RAQIV2UIMetric.ClientMemoryUsage]: {
    dataPointTransformerType: NumericDataPointTransformerType.ScaleBackBy1000000000,
  },
  [RAQIV2UIMetric.SessionDurationSeconds]: {
    dataPointTransformerType: NumericDataPointTransformerType.ScaleBackBy60,
  },
  [RAQIV2UIMetric.ServerMemoryUsage]: {
    dataPointTransformerType: NumericDataPointTransformerType.ScaleBackBy1000000000,
  },
  [RAQIV2UIMetric.ServerCpuTime]: {
    exploreModeChartType: ConfiguredExploreChartType.Area,
  },
  [RAQIV2UIMetric.ServerMemoryUsageV2]: {
    exploreModeChartType: ConfiguredExploreChartType.Area,
  },
  [RAQIV2Metric.ClientCpuTimeAvg]: {
    exploreModeChartType: ConfiguredExploreChartType.Area,
  },
  [RAQIV2UIMetric.ServerMemoryUsageByServerAge]: {
    exploreModeChartType: ConfiguredExploreChartType.DurationArea,
    exploreModeSpecOverride: {
      granularity: {
        override: RAQIV2MetricGranularity.None,
      },
      breakdown: {
        intersect: [RAQIV2Dimension.ServerAgeBucket],
      },
    },
  },
  [RAQIV2Metric.ItemAvatar3dLimitedAvailableQuantity]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemAvatar3dLimitedTotalQuantity]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemLifetimeCreatorEarning]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemLifetimeRebateAmount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemLifetimeRobuxSpent]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemLifetimeTransactionCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemLimitedSoldPercentage]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemPublishAdvance]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemTotalCreatorEarning]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Revenue', AVATAR_ANALYTICS_NAMESPACE),
    },
  },
  [RAQIV2Metric.ItemTotalRobuxSpent]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ItemTotalTransactionCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.ItemTotalTransactionCount'),
    },
  },
  [RAQIV2Metric.StoreTransactions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.StoreRevenue]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttribution1DPayerConversionRatio]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttribution1DPlaytimePerUserInMinutes]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttribution1DRobuxPerUser]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttribution30DPayerConversionRatio]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PayerConversion30D'),
      tooltipKey: tKeyNoNs('Description.Table.PayerConversion30D'),
    },
  },
  [RAQIV2Metric.ShareLinkAttribution30DPlaytimePerUserInMinutes]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttribution30DRobuxPerUser]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.RevenuePerUser30D'),
      tooltipKey: tKeyNoNs('Description.Table.RevenuePerUser30D'),
    },
  },
  [RAQIV2Metric.ShareLinkAttribution7DPayerConversionRatio]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttribution7DPlaytimePerUserInMinutes]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      titleKey: tKey('Title.Table.PlaytimePerUser7D'),
      tooltipKey: tKeyNoNs('Description.Table.PlaytimePerUser7D'),
    },
  },
  [RAQIV2Metric.ShareLinkAttribution7DRobuxPerUser]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttributionD1RetentionRatio]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttributionD30RetentionRatio]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.ShareLinkAttributionD7RetentionRatio]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKeyNoNs('Description.Table.D7Retention'),
    },
  },
  [RAQIV2Metric.ShareLinkQualifiedClickCVR]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKeyNoNs('Description.Table.UsersDetailPageCTR'),
    },
  },
  [RAQIV2Metric.ShareLinkQualifiedUniqueUsersWithPlaySessions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKeyNoNs('Description.Table.QualifiedUsersWithPlays'),
    },
  },
  [RAQIV2Metric.ShareLinkUniqueUsersWithClicks]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    columnDisplayConfigOverrides: {
      tooltipKey: tKeyNoNs('Description.Table.UsersWithDetailPageVisits'),
    },
  },
  [RAQIV2Metric.ShareLinkUniqueUsersWithPlaySessions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.AffiliateLinkDailyAverageRobuxBookingsPerReactivationSpender]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.AverageRobuxBookingsPerReactivationSpenderV3'),
      titleKey: tKey('Label.Metric.AverageRobuxBookingsPerReactivationSpenderV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyAffiliateActiveSpenderReactivationsPayoutRobux]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey(
        'Description.LifetimeEstimatedAffiliateActiveSpenderReactivationsPayoutRobuxV3',
      ),
      titleKey: tKey(
        'Label.Metric.LifetimeEstimatedAffiliateActiveSpenderReactivationsPayoutRobuxV3',
      ),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyQualifiedActiveSpenderReactivations]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeQualifiedActiveSpenderReactivationsV3'),
      titleKey: tKey('Label.Metric.LifetimeQualifiedActiveSpenderReactivationsV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyQualifiedReactivationsSpenders]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeQualifiedReactivationsSpendersV3'),
      titleKey: tKey('Label.Metric.LifetimeQualifiedReactivationsSpendersV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyAffiliateReactivationsPayoutRobux]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeEstimatedAffiliateReactivationsPayoutRobuxV3'),
      titleKey: tKey('Label.Metric.LifetimeEstimatedAffiliateReactivationsPayoutRobuxV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyQualifiedSignupSpenders]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeQualifiedSignupSpendersV3'),
      titleKey: tKey('Label.Metric.LifetimeQualifiedSignupSpendersV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyAverageRobuxBookingsPerSignupSpender]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.AverageRobuxBookingsPerSignupSpenderV3'),
      titleKey: tKey('Label.Metric.AverageRobuxBookingsPerSignupSpenderV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyAffiliateSignupsPayoutRobux]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeEstimatedAffiliateSignupsPayoutRobuxV3'),
      titleKey: tKey('Label.Metric.LifetimeEstimatedAffiliateSignupsPayoutRobuxV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyBookingsPerSpenderCombined]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.BookingsPerSpenderCombinedV3'),
      titleKey: tKey('Label.Metric.BookingsPerSpenderCombinedV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyVisits]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.Metric.AffiliateLinkDailyVisits'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyQualifiedSignups]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeQualifiedSignupsV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyQualifiedReactivations]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeQualifiedReactivationsV3'),
    },
  },
  [RAQIV2Metric.AffiliateLinkDailyTotalPayoutRobux]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.LifetimeEstimatedAffiliateCombinedPayoutRobuxV3'),
      titleKey: tKey('Label.Metric.LifetimeEstimatedAffiliateCombinedPayoutRobuxV3'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelSignups]: {
    columnDisplayConfigOverrides: {
      tooltipKey: tKey('Description.Metric.AESignups'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelReactivations]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.LifetimeQualifiedReactivationsV3'),
      tooltipKey: tKey('Description.Metric.AEReactivations'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelPercentOfNewUsers]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AEAudienceExpansionPercentage'),
      tooltipKey: tKey('Description.Metric.AEAudienceExpansionPercentage'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelRetentionD1]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AERetentionD1'),
      tooltipKey: tKey('Description.Metric.AERetentionD1'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelRetentionD7]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AERetentionD7'),
      tooltipKey: tKey('Description.Metric.AERetentionD7'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelPayerConversion7D]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AEPayerConversion7D'),
      tooltipKey: tKey('Description.Metric.AEPayerConversion7D'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelRevenuePerPayer7D]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AERevenuePerPayer7D'),
      tooltipKey: tKey('Description.Metric.AERevenuePerPayer7D'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelRevenuePerUser7D]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AERevenuePerUser7D'),
      tooltipKey: tKey('Description.Metric.AERevenuePerUser7D'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelPayerConversion60D]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AEPayerConversion60D'),
      tooltipKey: tKey('Label.Description.AEPayerConversion60D'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelRevenuePerPayer60D]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AERevenuePerPayer60D'),
      tooltipKey: tKey('Label.Description.AERevenuePerPayer60D'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelRevenuePerUser60D]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.AERevenuePerUser60D'),
      tooltipKey: tKey('Label.Description.AERevenuePerUser60D'),
    },
  },
  [RAQIV2Metric.CreatorRewardsAudienceExpansionFunnelEstimatedPayout]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.CreatorRewardsLifetimeEstimatedAffiliatePayoutRobux'),
      tooltipKey: tKey('Label.Description.AERevenuePerPayer60D'),
    },
  },
  [RAQIV2Metric.FriendReferralAverageRobuxBookingsPerSpender]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.FriendReferralLifetimeEstimatedAffiliatePayoutRobux]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.FriendReferralLifetimeQualifiedSignups]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.FriendReferralLifetimeQualifiedSpenders]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.FriendReferralLifetimeVisits]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.PlayerFeedbackVotesCount]: {
    defaultTotalSummaryTypes: [],
    exploreModeChartType: ConfiguredExploreChartType.Column,
  },
  [RAQIV2UIMetric.MatchmakingCategoricalCustomSignalsSimilarityRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey(
        'Label.Metric.MatchmakingCategoricalCustomSignalsSimilarityRatio',
        MATCHMAKING_NAMESPACE,
      ),
      tooltipKey: tKey(
        'Description.MatchmakingCategoricalCustomSignalsSimilarityRatio',
        MATCHMAKING_NAMESPACE,
      ),
    },
  },
  [RAQIV2UIMetric.MatchmakingNumericCustomSignalsDifference]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey(
        'Label.Metric.MatchmakingNumericCustomSignalsDifference',
        MATCHMAKING_NAMESPACE,
      ),
      tooltipKey: tKey(
        'Description.MatchmakingNumericCustomSignalsDifference',
        MATCHMAKING_NAMESPACE,
      ),
    },
  },
  [RAQIV2Metric.MatchmakingPlayerAttributesLoadingStatusAvg]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey(
        'Label.Metric.MatchmakingPlayerAttributesLoadingStatusAvg',
        MATCHMAKING_NAMESPACE,
      ),
      tooltipKey: tKey(
        'Description.MatchmakingPlayerAttributesLoadingStatusAvg',
        MATCHMAKING_NAMESPACE,
      ),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsAgeDifference]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsAgeDifference', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsAgeDifference', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsCommonChatGroupRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsCommonChatGroupRatio', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsCommonChatGroupRatio', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsCommonDeviceTypeRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsCommonDeviceTypeRatio', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey(
        'Description.MatchmakingSignalsCommonDeviceTypeRatio',
        MATCHMAKING_NAMESPACE,
      ),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsCommonLanguageRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsCommonLanguageRatio', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsCommonLanguageRatio', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsDeltaPing]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsDeltaPing', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsDeltaPing', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsEstimatePing]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsEstimatedPing', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsEstimatedPing', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsOccupancyRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsOccupancyRatio', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsOccupancyRatio', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsPlayHistoryDifference]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsPlayHistoryDifference', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey(
        'Description.MatchmakingSignalsPlayHistoryDifference',
        MATCHMAKING_NAMESPACE,
      ),
    },
  },
  [RAQIV2Metric.MatchmakingSignalsPreferredPlayerMatchRatioAvg]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsFriendsMatchRatioAvg', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsFriendsMatchRatioAvg', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2UIMetric.MatchmakingSignalsVoiceChatRatio]: {
    columnDisplayConfigOverrides: {
      titleKey: tKey('Label.Metric.MatchmakingSignalsVoiceChatRatio', MATCHMAKING_NAMESPACE),
      tooltipKey: tKey('Description.MatchmakingSignalsVoiceChatRatio', MATCHMAKING_NAMESPACE),
    },
  },
  [RAQIV2Metric.DataStoreListRequests]: {
    defaultTotalSummaryTypes: [{ type: CoreChartSummaryType.Average }],
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreReadRequestsQuotaStandard]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreWriteRequestsQuotaOrdered]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreStorageQuotaBytes]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreStorageUsageBytes]: {
    defaultTotalSummaryTypes: [],
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreWriteRequests]: {
    defaultTotalSummaryTypes: [{ type: CoreChartSummaryType.Average }],
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreRequestsByStatus]: {
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreRequestsByEndpoint]: {
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreRemoveRequests]: {
    defaultTotalSummaryTypes: [{ type: CoreChartSummaryType.Average }],
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreRemoveRequestsQuotaStandard]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreRemoveRequestsQuotaOrdered]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreReadRequestsQuotaOrdered]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreWriteRequestsQuotaStandard]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreListRequestsQuotaStandard]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreListRequestsQuotaOrdered]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreListRequestsQuota]: {
    defaultTotalSummaryTypes: [],
  },
  [RAQIV2Metric.DataStoreReadRequests]: {
    exploreModeChartType: ConfiguredExploreChartType.Spline,
    defaultTotalSummaryTypes: [{ type: CoreChartSummaryType.Average }],
  },
  [RAQIV2Metric.DataStoreConsumedReadRequests]: {
    defaultTotalSummaryTypes: QUOTA_PERCENTAGE_SUMMARY,
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreConsumedWriteRequests]: {
    defaultTotalSummaryTypes: QUOTA_PERCENTAGE_SUMMARY,
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreConsumedListRequests]: {
    defaultTotalSummaryTypes: QUOTA_PERCENTAGE_SUMMARY,
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.DataStoreConsumedRemoveRequests]: {
    defaultTotalSummaryTypes: QUOTA_PERCENTAGE_SUMMARY,
    exploreModeChartType: ConfiguredExploreChartType.Spline,
  },
  [RAQIV2Metric.CommerceGMV]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceQuantitySold]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceClicks]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceImpressions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceOrders]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceCheckouts]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceUniqueClicks]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceUniqueImpressions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceUniqueCheckouts]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommerceUniqueOrders]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.AdsPublisherReportingTotalRevenueRobux]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.AdsPublisherReportingTotalImpressions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.AdsPublisherReportingVideo2DRevenueRobux]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.AdsPublisherReportingVideo2DImpressions]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.AdsPublisherReportingVideo2DDailyUniqueViewer]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityGroupPageViews]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityGroupPageUniqueVisitors]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityMembershipChangeEvents]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityForumContentEventCount]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityForumContentUniqueUsers]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
  },
  [RAQIV2Metric.CommunityMembershipCount]: {
    defaultTotalSummaryTypes: LAST_VALUE_SUMMARY,
  },
  [RAQIV2Metric.VideoServiceExclusivePlaybackSeconds]: {
    defaultTotalSummaryTypes: TOTAL_SUMMATION_SUMMARY,
    dataPointTransformerType: NumericDataPointTransformerType.ScaleBackBy3600,
  },
  [RAQIV2Metric.BandwidthTotalRecvMaxBytes]: {
    dataPointTransformerType: NumericDataPointTransformerType.ScaleBackBy1000,
  },
  [RAQIV2Metric.BandwidthTotalSendMaxBytes]: {
    dataPointTransformerType: NumericDataPointTransformerType.ScaleBackBy1000,
  },
};

export const CONFIGURED_NON_NUMERIC_METRIC_DISPLAY_OVERRIDES: Readonly<
  Partial<Record<TRAQIV2Metric, ConfiguredNonNumericMetricDisplayOverride>>
> = {
  [RAQIV2Metric.ThumbnailWinningSegments]: {
    rendererType: ConfiguredMetricValueRendererType.WinningSegments,
    valueTranslationKeys: {
      male_below_13: { name: tKey('Label.WinningSegment.MaleBelow13') },
      female_below_13: { name: tKey('Label.WinningSegment.FemaleBelow13') },
      male_above_13: { name: tKey('Label.WinningSegment.MaleAbove13') },
      female_above_13: { name: tKey('Label.WinningSegment.FemaleAbove13') },
      below_18: { name: tKey('Label.WinningSegment.Below18') },
      above_or_equal_18: { name: tKey('Label.WinningSegment.AboveOrEqual18') },
    },
  },
};

export const getConfiguredMetricDisplayConfig = (
  metric: TRAQIV2Metric,
): ConfiguredMetricDisplayConfig => {
  const metricConfig = RAQIV2MetricDisplayConfig[metric];
  const unitOverride = CONFIGURED_METRIC_UNIT_DISPLAY_OVERRIDE[metric];

  if (metricConfig.valueType === RAQIV2MetricValueType.Numeric) {
    return {
      ...DEFAULT_BASE_METRIC_DISPLAY_CONFIG,
      ...metricConfig,
      ...CONFIGURED_NUMERIC_METRIC_DISPLAY_OVERRIDES[metric],
      valueType: metricConfig.valueType,
      ...(unitOverride
        ? { unit: unitOverride.unit, decimalPrecision: unitOverride.decimalPrecision }
        : {}),
    };
  }

  return {
    ...DEFAULT_BASE_METRIC_DISPLAY_CONFIG,
    ...metricConfig,
    ...CONFIGURED_NON_NUMERIC_METRIC_DISPLAY_OVERRIDES[metric],
    valueType: metricConfig.valueType,
    ...(unitOverride
      ? { unit: unitOverride.unit, decimalPrecision: unitOverride.decimalPrecision }
      : {}),
  };
};

export const getConfiguredPreferredChartType = (
  metric: TRAQIV2Metric | null,
): ConfiguredExploreChartType =>
  metric
    ? (getConfiguredMetricDisplayConfig(metric).exploreModeChartType ??
      ConfiguredExploreChartType.Spline)
    : ConfiguredExploreChartType.Spline;

type DataStatusLegendPair = NonNullable<TRAQIV2MetricDisplayConfig['dataStatusLegend']>;

const legendSignature = (legend: DataStatusLegendPair): string =>
  [
    legend.complete.namespace,
    legend.complete.key,
    legend.incomplete.namespace,
    legend.incomplete.key,
  ].join('\0');

export const getConfiguredIncompleteDataStatusLegend = (
  uiMetrics: readonly TRAQIV2Metric[],
): {
  readonly complete: { readonly key: string; readonly namespace: string };
  readonly incomplete: { readonly key: string; readonly namespace: string };
} => {
  const legends = uiMetrics.flatMap((uiMetric) => {
    const legend = RAQIV2MetricDisplayConfig[uiMetric]?.dataStatusLegend;
    return legend ? [legend] : [];
  });
  const agreed = legends[0];
  if (
    !agreed ||
    legends.length !== uiMetrics.length ||
    legends.some((legend) => legendSignature(legend) !== legendSignature(agreed))
  ) {
    return {
      complete: { key: 'Label.TypeLegendComplete', namespace: ANALYTICS_TRANSLATION_NAMESPACE },
      incomplete: {
        key: 'Label.TypeLegendIncomplete',
        namespace: ANALYTICS_TRANSLATION_NAMESPACE,
      },
    };
  }
  return {
    complete: { key: agreed.complete.key, namespace: agreed.complete.namespace },
    incomplete: { key: agreed.incomplete.key, namespace: agreed.incomplete.namespace },
  };
};
