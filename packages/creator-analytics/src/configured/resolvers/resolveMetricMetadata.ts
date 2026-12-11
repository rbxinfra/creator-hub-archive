import {
  RAQIV2Metric,
  RAQIV2MetricDisplayConfig,
  RAQIV2MetricGranularity,
  RAQIV2MetricToSupportedDimensions,
  RAQIV2MetricToSupportedGranularities,
  RAQIV2MetricToSupportsPeriodSummary,
  RAQIV2MetricUnit,
  RAQIV2MetricValueType,
  RAQIV2UIMetric,
  RAQIV2UIMetricToAPIConfig,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Metric,
  type TRAQIV2MetricDisplayConfig,
  type TRAQIV2UIMetric,
} from '@rbx/creator-hub-analytics-config';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  AnalyticsSpecialNumberFormatting,
  CoreChartSummaryType,
  NumericDataPointTransformerType,
  StartDateCategory,
  type CoreCompoundSummaryType,
  type MetricApiMapping,
  type MetricMetadata,
  type NormalizedQuotaConfig,
  type TranslationDescriptor,
} from '../../core/types/metadata';
import { AnalyticsGranularity } from '../../core/types/protocol';
import { normalizeQuotaConfig } from '../../core/utils/quota';

const METRIC_UNIT_DISPLAY_OVERRIDE: Readonly<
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

const IN_EXPERIENCE_CURRENCY_METRICS: ReadonlySet<TRAQIV2Metric> = new Set([
  RAQIV2Metric.EconomyTransactionAmount,
  RAQIV2Metric.EconomyTransactionAmountSinks,
  RAQIV2Metric.EconomyAverageWalletBalance,
]);

const DATA_POINT_TRANSFORMER_BY_METRIC: Readonly<
  Partial<Record<TRAQIV2UIMetric, NumericDataPointTransformerType>>
> = {
  [RAQIV2Metric.ComputeEfficiency]: NumericDataPointTransformerType.ScaleBackBy100,
  [RAQIV2Metric.TotalSessionsEndedInBucket]: NumericDataPointTransformerType.PercentageOfFirstPoint,
  [RAQIV2UIMetric.ClientMemoryUsage]: NumericDataPointTransformerType.ScaleBackBy1000000000,
  [RAQIV2UIMetric.SessionDurationSeconds]: NumericDataPointTransformerType.ScaleBackBy60,
  [RAQIV2UIMetric.ServerMemoryUsage]: NumericDataPointTransformerType.ScaleBackBy1000000000,
  [RAQIV2Metric.VideoServiceExclusivePlaybackSeconds]:
    NumericDataPointTransformerType.ScaleBackBy3600,
  [RAQIV2Metric.BandwidthTotalRecvMaxBytes]: NumericDataPointTransformerType.ScaleBackBy1000,
  [RAQIV2Metric.BandwidthTotalSendMaxBytes]: NumericDataPointTransformerType.ScaleBackBy1000,
};

const TOTAL_SERIES_NAME_OVERRIDE_BY_METRIC: Readonly<
  Partial<Record<TRAQIV2UIMetric, TranslationDescriptor>>
> = {
  [RAQIV2Metric.TotalSessionsEndedInBucket]: {
    key: 'Label.PlayersPercentage',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
};

const TOTAL_SUMMATION_SUMMARY: readonly CoreCompoundSummaryType[] = [
  { type: CoreChartSummaryType.Total },
];
const LAST_VALUE_SUMMARY: readonly CoreCompoundSummaryType[] = [
  { type: CoreChartSummaryType.LastValue },
];
const AVERAGE_AND_TOTAL_SUMMARY: readonly CoreCompoundSummaryType[] = [
  { type: CoreChartSummaryType.Average },
  { type: CoreChartSummaryType.Total },
];
const QUOTA_PERCENTAGE_SUMMARY: readonly CoreCompoundSummaryType[] = [
  { type: CoreChartSummaryType.QuotaPercentageUsage },
];
const EMPTY_SUMMARY_LIST: readonly CoreCompoundSummaryType[] = [];
const DEFAULT_AVERAGE_SUMMARY: readonly CoreCompoundSummaryType[] = [
  { type: CoreChartSummaryType.Average },
];

const TOTAL_SUMMATION_METRICS: readonly TRAQIV2UIMetric[] = [
  RAQIV2Metric.CreatorRewardsLifetimeEstimatedAffiliatePayoutRobux,
  RAQIV2Metric.CreatorRewardsLifetimeQualifiedReactivations,
  RAQIV2Metric.CreatorRewardsLifetimeQualifiedSignups,
  RAQIV2Metric.CreatorRewardsLifetimeQualifiedSpenders,
  RAQIV2Metric.CommunityAnnouncementEventCount,
  RAQIV2Metric.CommunityAnnouncementUniqueUsers,
  RAQIV2Metric.EconomyTransactionAmount,
  RAQIV2Metric.EconomyTransactionAmountSinks,
  RAQIV2Metric.EconomyTransactionCount,
  RAQIV2Metric.FunnelStepOverallCompletionRate,
  RAQIV2Metric.FunnelUserOverallCompletionRate,
  RAQIV2Metric.FunnelUserTotalCount,
  RAQIV2Metric.FunnelStepTotalCount,
  RAQIV2Metric.JourneyTotalUsers,
  RAQIV2Metric.JourneyCompletionUsers,
  RAQIV2Metric.JourneyEntryTransitions,
  RAQIV2Metric.JourneyLastStageTransitions,
  RAQIV2Metric.JourneyStageUserCount,
  RAQIV2Metric.JourneyStageTransitionCount,
  RAQIV2Metric.JourneyNodeUserCount,
  RAQIV2Metric.JourneyNodeUserChurnCount,
  RAQIV2Metric.JourneyNodeTransitionCount,
  RAQIV2Metric.JourneyNodeTransitionChurnCount,
  RAQIV2Metric.ItemMonetizationRevenue,
  RAQIV2Metric.ItemMonetizationSales,
  RAQIV2Metric.ThumbnailImpressions,
  RAQIV2Metric.ThumbnailQualifiedPlays,
  RAQIV2Metric.ItemAvatar3dLimitedAvailableQuantity,
  RAQIV2Metric.ItemAvatar3dLimitedTotalQuantity,
  RAQIV2Metric.ItemLifetimeCreatorEarning,
  RAQIV2Metric.ItemLifetimeRebateAmount,
  RAQIV2Metric.ItemLifetimeRobuxSpent,
  RAQIV2Metric.ItemLifetimeTransactionCount,
  RAQIV2Metric.ItemLimitedSoldPercentage,
  RAQIV2Metric.ItemPublishAdvance,
  RAQIV2Metric.ItemTotalCreatorEarning,
  RAQIV2Metric.ItemTotalRobuxSpent,
  RAQIV2Metric.ItemTotalTransactionCount,
  RAQIV2Metric.StoreTransactions,
  RAQIV2Metric.StoreRevenue,
  RAQIV2Metric.ShareLinkAttribution1DPayerConversionRatio,
  RAQIV2Metric.ShareLinkAttribution1DPlaytimePerUserInMinutes,
  RAQIV2Metric.ShareLinkAttribution1DRobuxPerUser,
  RAQIV2Metric.ShareLinkAttribution30DPayerConversionRatio,
  RAQIV2Metric.ShareLinkAttribution30DPlaytimePerUserInMinutes,
  RAQIV2Metric.ShareLinkAttribution30DRobuxPerUser,
  RAQIV2Metric.ShareLinkAttribution7DPayerConversionRatio,
  RAQIV2Metric.ShareLinkAttribution7DPlaytimePerUserInMinutes,
  RAQIV2Metric.ShareLinkAttribution7DRobuxPerUser,
  RAQIV2Metric.ShareLinkAttributionD1RetentionRatio,
  RAQIV2Metric.ShareLinkAttributionD30RetentionRatio,
  RAQIV2Metric.ShareLinkAttributionD7RetentionRatio,
  RAQIV2Metric.ShareLinkQualifiedUniqueUsersWithPlaySessions,
  RAQIV2Metric.ShareLinkUniqueUsersWithClicks,
  RAQIV2Metric.ShareLinkUniqueUsersWithPlaySessions,
  RAQIV2Metric.FriendReferralAverageRobuxBookingsPerSpender,
  RAQIV2Metric.FriendReferralLifetimeEstimatedAffiliatePayoutRobux,
  RAQIV2Metric.FriendReferralLifetimeQualifiedSignups,
  RAQIV2Metric.FriendReferralLifetimeQualifiedSpenders,
  RAQIV2Metric.FriendReferralLifetimeVisits,
  RAQIV2Metric.CommerceGMV,
  RAQIV2Metric.CommerceQuantitySold,
  RAQIV2Metric.CommerceClicks,
  RAQIV2Metric.CommerceImpressions,
  RAQIV2Metric.CommerceOrders,
  RAQIV2Metric.CommerceCheckouts,
  RAQIV2Metric.CommerceUniqueClicks,
  RAQIV2Metric.CommerceUniqueImpressions,
  RAQIV2Metric.CommerceUniqueCheckouts,
  RAQIV2Metric.CommerceUniqueOrders,
  RAQIV2Metric.AdsPublisherReportingTotalRevenueRobux,
  RAQIV2Metric.AdsPublisherReportingTotalImpressions,
  RAQIV2Metric.AdsPublisherReportingVideo2DRevenueRobux,
  RAQIV2Metric.AdsPublisherReportingVideo2DImpressions,
  RAQIV2Metric.AdsPublisherReportingVideo2DDailyUniqueViewer,
  RAQIV2Metric.CommunityGroupPageViews,
  RAQIV2Metric.CommunityGroupPageUniqueVisitors,
  RAQIV2Metric.CommunityMembershipChangeEvents,
  RAQIV2Metric.CommunityForumContentEventCount,
  RAQIV2Metric.CommunityForumContentUniqueUsers,
  RAQIV2Metric.VideoServiceExclusivePlaybackSeconds,
];

const NO_SUMMARY_METRICS: readonly TRAQIV2UIMetric[] = [
  RAQIV2Metric.PlayerFeedbackVotesCount,
  RAQIV2Metric.DataStoreReadRequestsQuotaStandard,
  RAQIV2Metric.DataStoreWriteRequestsQuotaOrdered,
  RAQIV2Metric.DataStoreStorageQuotaBytes,
  RAQIV2Metric.DataStoreStorageUsageBytes,
  RAQIV2Metric.DataStoreRemoveRequestsQuotaStandard,
  RAQIV2Metric.DataStoreRemoveRequestsQuotaOrdered,
  RAQIV2Metric.DataStoreReadRequestsQuotaOrdered,
  RAQIV2Metric.DataStoreWriteRequestsQuotaStandard,
  RAQIV2Metric.DataStoreListRequestsQuotaStandard,
  RAQIV2Metric.DataStoreListRequestsQuotaOrdered,
  RAQIV2Metric.DataStoreListRequestsQuota,
];

const SESSIONS_ENDED_SINGLE_POINT_X_SECONDS = 300;
const SECONDS_IN_MINUTE = 60;

const buildDefaultSummaryTypesMap = (): ReadonlyMap<
  TRAQIV2UIMetric,
  readonly CoreCompoundSummaryType[]
> => {
  const map = new Map<TRAQIV2UIMetric, readonly CoreCompoundSummaryType[]>();
  for (const metric of TOTAL_SUMMATION_METRICS) {
    map.set(metric, TOTAL_SUMMATION_SUMMARY);
  }
  for (const metric of NO_SUMMARY_METRICS) {
    map.set(metric, EMPTY_SUMMARY_LIST);
  }
  map.set(RAQIV2Metric.CommunityAnnouncementNotificationCTR, LAST_VALUE_SUMMARY);
  map.set(RAQIV2Metric.CommunityMembershipCount, LAST_VALUE_SUMMARY);
  map.set(RAQIV2Metric.UniqueUsersWithPlaySessions, AVERAGE_AND_TOTAL_SUMMARY);
  map.set(RAQIV2Metric.UniqueUsersWithImpressions, AVERAGE_AND_TOTAL_SUMMARY);
  map.set(RAQIV2Metric.QualifiedUniqueUsersWithPlaySessions, AVERAGE_AND_TOTAL_SUMMARY);
  map.set(RAQIV2Metric.DailyRevenue, AVERAGE_AND_TOTAL_SUMMARY);
  map.set(RAQIV2Metric.DataStoreConsumedReadRequests, QUOTA_PERCENTAGE_SUMMARY);
  map.set(RAQIV2Metric.DataStoreConsumedWriteRequests, QUOTA_PERCENTAGE_SUMMARY);
  map.set(RAQIV2Metric.DataStoreConsumedListRequests, QUOTA_PERCENTAGE_SUMMARY);
  map.set(RAQIV2Metric.DataStoreConsumedRemoveRequests, QUOTA_PERCENTAGE_SUMMARY);
  map.set(RAQIV2Metric.TotalSessionsEndedInBucket, [
    {
      type: CoreChartSummaryType.SinglePoint,
      selectedXValue: SESSIONS_ENDED_SINGLE_POINT_X_SECONDS,
      specificLabel: {
        descriptor: {
          key: 'Label.PercentageInSummary',
          namespace: ANALYTICS_TRANSLATION_NAMESPACE,
        },
        arguments: {
          minute: Math.floor(SESSIONS_ENDED_SINGLE_POINT_X_SECONDS / SECONDS_IN_MINUTE).toString(),
        },
      },
    },
  ]);
  return map;
};

const DEFAULT_SUMMARY_TYPES_BY_METRIC = buildDefaultSummaryTypesMap();

const NON_NUMERIC_UI_METRICS: ReadonlySet<string> = new Set([
  RAQIV2Metric.ThumbnailWinningSegments,
]);

export type ConfiguredNonNumericUIMetric = typeof RAQIV2Metric.ThumbnailWinningSegments;
export type ConfiguredNumericUIMetric = Exclude<TRAQIV2UIMetric, ConfiguredNonNumericUIMetric>;

const ALL_RAQIV2_METRICS: ReadonlySet<string> = new Set(Object.values(RAQIV2Metric));
const ALL_RAQIV2_UI_METRICS: ReadonlySet<string> = new Set(Object.values(RAQIV2UIMetric));

export const isConfiguredRAQIV2Metric = (value: string): value is RAQIV2Metric =>
  ALL_RAQIV2_METRICS.has(value);

export const isConfiguredRAQIV2OnlyUIMetric = (value: string): value is RAQIV2UIMetric =>
  ALL_RAQIV2_UI_METRICS.has(value);

export const isConfiguredRAQIV2UIMetric = (value: string): value is TRAQIV2UIMetric =>
  isConfiguredRAQIV2Metric(value) || isConfiguredRAQIV2OnlyUIMetric(value);

export const isConfiguredNumericUIMetric = (value: string): value is ConfiguredNumericUIMetric =>
  isConfiguredRAQIV2UIMetric(value) &&
  !NON_NUMERIC_UI_METRICS.has(value) &&
  RAQIV2MetricDisplayConfig[value]?.valueType === RAQIV2MetricValueType.Numeric;

// Forward retention's None point is SUM(returned) / SUM(new) over the range:
// a weighted average for the summary and comparison chip, not a cumulative total.
const PERIOD_SUMMARY_ONLY_NONE_GRANULARITY_METRICS: ReadonlySet<TRAQIV2Metric> = new Set([
  RAQIV2Metric.ForwardD1Retention,
  RAQIV2Metric.ForwardD7Retention,
  RAQIV2Metric.ForwardD30Retention,
]);

const SUPPORTED_GRANULARITIES_BY_METRIC: Partial<
  Record<TRAQIV2Metric, readonly RAQIV2MetricGranularity[]>
> = RAQIV2MetricToSupportedGranularities;

/**
 * UI choices exclude summary-only None; backend capability checks should use
 * RAQIV2MetricToSupportedGranularities directly. Missing entries stay undefined
 * so callers can distinguish an unknown metric from an empty list.
 */
export const getSelectableGranularitiesForMetric = (
  metric: TRAQIV2Metric,
): readonly RAQIV2MetricGranularity[] | undefined => {
  const supported = SUPPORTED_GRANULARITIES_BY_METRIC[metric];
  if (!supported || !PERIOD_SUMMARY_ONLY_NONE_GRANULARITY_METRICS.has(metric)) {
    return supported;
  }
  return supported.filter((granularity) => granularity !== RAQIV2MetricGranularity.None);
};

export const isGranularitySelectableForMetric = (
  metric: TRAQIV2Metric,
  granularity: RAQIV2MetricGranularity,
): boolean => getSelectableGranularitiesForMetric(metric)?.includes(granularity) ?? false;

// Extended Services expose per-minute data. Keep the usual Last 1 Day options
// and add OneMinute (the default same-day list only goes down to half-hour).
const EXTENDED_SERVICES_LAST_1_DAY_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneMinute,
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
];

const CONCURRENT_LAST_28_DAYS_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
];

const ERROR_COUNT_LAST_28_DAYS_GRANULARITIES: readonly AnalyticsGranularity[] = [
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
];

const NONE_ONLY_GRANULARITIES: readonly AnalyticsGranularity[] = [AnalyticsGranularity.None];

// Extend this opt-in list as other Extended Services adopt minutely-on-Last-1-Day.
const EXTENDED_SERVICES_MINUTELY_METRICS: readonly TRAQIV2UIMetric[] = [
  RAQIV2Metric.BadgeServiceRequests,
  RAQIV2Metric.DataStoreStorageUsageBytes,
  RAQIV2Metric.DataStoreStorageQuotaBytes,
  RAQIV2Metric.DataStoreRequests,
  RAQIV2Metric.DataStoreRequestsByEndpoint,
  RAQIV2Metric.DataStoreRequestsByStatus,
  RAQIV2Metric.DataStoreReadRequests,
  RAQIV2Metric.DataStoreReadRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedReadRequests,
  RAQIV2Metric.DataStoreWriteRequests,
  RAQIV2Metric.DataStoreWriteRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedWriteRequests,
  RAQIV2Metric.DataStoreListRequests,
  RAQIV2Metric.DataStoreListRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedListRequests,
  RAQIV2Metric.DataStoreRemoveRequests,
  RAQIV2Metric.DataStoreRemoveRequestsByEndpoint,
  RAQIV2Metric.DataStoreConsumedRemoveRequests,
  RAQIV2Metric.MemoryStoreErrorRateAlert,
  RAQIV2Metric.MemoryStoreMemoryQuotaBytes,
  RAQIV2Metric.MemoryStoreMemoryUsageAlert,
  RAQIV2Metric.MemoryStoreMemoryUsageBytes,
  RAQIV2Metric.MemoryStoreRequests,
  RAQIV2Metric.MemoryStoreRequestsByEndpoint,
  RAQIV2Metric.MemoryStoreRequestsByStatus,
  RAQIV2Metric.MemoryStoreRequestUnits,
  RAQIV2Metric.MemoryStoreRequestUnitsByEndpoint,
  RAQIV2Metric.MemoryStoreRequestUnitsQuota,
  RAQIV2Metric.MemoryStoreThrottlingAlert,
  RAQIV2Metric.VideoServiceExclusivePlaybackSeconds,
];

const CONCURRENT_28_DAY_METRICS: readonly TRAQIV2UIMetric[] = [
  RAQIV2Metric.ConcurrentPlayers,
  RAQIV2Metric.PeakConcurrentPlayers,
  RAQIV2Metric.ComputeEfficiency,
  RAQIV2Metric.ClientCrashRate15m,
  RAQIV2UIMetric.ClientFps,
  RAQIV2UIMetric.ClientMemoryUsage,
  RAQIV2UIMetric.ClientMemoryUsagePercentage,
  RAQIV2UIMetric.SessionDurationSeconds,
  RAQIV2UIMetric.ServerFrameRate,
  RAQIV2UIMetric.ServerMemoryUsage,
  RAQIV2UIMetric.CoresPerServer,
  RAQIV2UIMetric.ServerCpuTime,
  RAQIV2UIMetric.ServerMemoryUsageV2,
];

// Per-metric overrides replace the usual matrix for specific start-date
// categories, e.g. exposing finer intervals for concurrent players for 28 days.
const buildGranularityOverridesMap = (): ReadonlyMap<
  TRAQIV2UIMetric,
  Readonly<Partial<Record<StartDateCategory, readonly AnalyticsGranularity[]>>>
> => {
  const map = new Map<
    TRAQIV2UIMetric,
    Readonly<Partial<Record<StartDateCategory, readonly AnalyticsGranularity[]>>>
  >();

  for (const metric of EXTENDED_SERVICES_MINUTELY_METRICS) {
    map.set(metric, {
      [StartDateCategory.WithinLast1Day]: EXTENDED_SERVICES_LAST_1_DAY_GRANULARITIES,
    });
  }
  for (const metric of CONCURRENT_28_DAY_METRICS) {
    map.set(metric, {
      [StartDateCategory.WithinLast28Days]: CONCURRENT_LAST_28_DAYS_GRANULARITIES,
    });
  }
  // Only None is appropriate for the server memory by age chart.
  map.set(RAQIV2UIMetric.ServerMemoryUsageByServerAge, {
    [StartDateCategory.WithinLastHour]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast1Day]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast7Days]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast28Days]: NONE_ONLY_GRANULARITIES,
    [StartDateCategory.WithinLast365Days]: NONE_ONLY_GRANULARITIES,
  });
  map.set(RAQIV2Metric.ErrorCount, {
    [StartDateCategory.WithinLast28Days]: ERROR_COUNT_LAST_28_DAYS_GRANULARITIES,
  });

  return map;
};

const GRANULARITY_OVERRIDES_BY_METRIC = buildGranularityOverridesMap();

const resolveApiMapping = (metric: TRAQIV2UIMetric): MetricApiMapping => {
  if (isConfiguredRAQIV2OnlyUIMetric(metric)) {
    const apiConfig = RAQIV2UIMetricToAPIConfig[metric];
    if (apiConfig.dimension === RAQIV2UIPseudoDimension.PercentileType) {
      return {
        kind: 'percentileFanout',
        defaultMetric: apiConfig.defaultMetric,
        dimension: apiConfig.dimension,
        byPercentileType: apiConfig.byPercentileType,
      };
    }
    return {
      kind: 'aggregationFanout',
      defaultMetric: apiConfig.defaultMetric,
      dimension: apiConfig.dimension,
      byAggregationType: apiConfig.byAggregationType,
    };
  }
  return {
    kind: 'direct',
    defaultMetric: metric,
  };
};

const metricMetadataCache = new Map<TRAQIV2UIMetric, MetricMetadata>();

export const resolveMetricMetadata = (metric: TRAQIV2UIMetric): MetricMetadata | undefined => {
  const cached = metricMetadataCache.get(metric);
  if (cached) {
    return cached;
  }

  const displayConfig: TRAQIV2MetricDisplayConfig | undefined = RAQIV2MetricDisplayConfig[metric];
  if (!displayConfig) {
    return undefined;
  }

  const supportedGranularities = SUPPORTED_GRANULARITIES_BY_METRIC[metric] ?? [];
  const selectableGranularities = getSelectableGranularitiesForMetric(metric) ?? [];
  const supportedDimensions = RAQIV2MetricToSupportedDimensions[metric] ?? [];
  const supportsPeriodSummary = RAQIV2MetricToSupportsPeriodSummary[metric] ?? false;
  const allowedGranularitiesByStartDateCategory = GRANULARITY_OVERRIDES_BY_METRIC.get(metric);

  const unitOverride = METRIC_UNIT_DISPLAY_OVERRIDE[metric];
  const specialNumberFormatting = IN_EXPERIENCE_CURRENCY_METRICS.has(metric)
    ? AnalyticsSpecialNumberFormatting.InExperienceCurrency
    : undefined;
  const dataPointTransformerType = DATA_POINT_TRANSFORMER_BY_METRIC[metric];
  const totalSeriesNameOverride = TOTAL_SERIES_NAME_OVERRIDE_BY_METRIC[metric];
  const defaultTotalSummaryTypes =
    displayConfig.valueType === RAQIV2MetricValueType.Numeric
      ? (DEFAULT_SUMMARY_TYPES_BY_METRIC.get(metric) ?? DEFAULT_AVERAGE_SUMMARY)
      : undefined;

  const resolved: MetricMetadata = {
    id: metric,
    apiMapping: resolveApiMapping(metric),
    resourceTypes: displayConfig.resourceTypes,
    valueType: displayConfig.valueType,
    unit: unitOverride?.unit ?? displayConfig.unit,
    decimalPrecision: unitOverride?.decimalPrecision ?? displayConfig.decimalPrecision,
    isPositiveGood: displayConfig.isPositiveGood,
    localizedName: displayConfig.localizedName,
    localizedDescription: displayConfig.localizedDescription,
    retentionDurationDays: displayConfig.retentionDurationDays,
    supportedGranularities,
    selectableGranularities,
    ...(allowedGranularitiesByStartDateCategory ? { allowedGranularitiesByStartDateCategory } : {}),
    supportedDimensions,
    supportsPeriodSummary,
    isEligibleForAlerting: displayConfig.isEligibleForAlerting,
    suffix: displayConfig.suffix,
    noDataFallback: displayConfig.noDataFallback,
    fillMissingDatapoints: displayConfig.fillMissingDatapoints,
    rawQuotaConfig: displayConfig.quotaConfig,
    dataStatusLegend: displayConfig.dataStatusLegend,
    ...(specialNumberFormatting ? { specialNumberFormatting } : {}),
    ...(dataPointTransformerType ? { dataPointTransformerType } : {}),
    ...(totalSeriesNameOverride ? { totalSeriesNameOverride } : {}),
    ...(defaultTotalSummaryTypes ? { defaultTotalSummaryTypes } : {}),
  };

  metricMetadataCache.set(metric, resolved);
  return resolved;
};

type CodegenQuotaConfig = NonNullable<TRAQIV2MetricDisplayConfig['quotaConfig']>;

export const normalizeConfiguredQuotaConfig = <TKey = TranslationDescriptor>(
  codegenQuotaConfig: CodegenQuotaConfig | undefined,
  mapLabelKey: (label: TranslationDescriptor) => TKey | undefined,
): NormalizedQuotaConfig<ConfiguredNumericUIMetric, TKey> | undefined =>
  normalizeQuotaConfig({
    rawQuotaConfig: codegenQuotaConfig,
    isChartableMetric: isConfiguredNumericUIMetric,
    mapLabelKey,
  });

/** Resolve the metric's codegen quota into the discriminated union used by the chart pipeline. */
export const getConfiguredQuotaConfigForMetric = <TKey = TranslationDescriptor>(
  metric: TRAQIV2Metric,
  mapLabelKey: (label: TranslationDescriptor) => TKey | undefined,
): NormalizedQuotaConfig<ConfiguredNumericUIMetric, TKey> | undefined =>
  normalizeConfiguredQuotaConfig(RAQIV2MetricDisplayConfig[metric]?.quotaConfig, mapLabelKey);
