import {
  RAQIV2AdFormat,
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-hub-analytics-config';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import type { FormattedText } from '@modules/analytics-translations/types';
import type { TAnalyticsMetricTableColumnConfig } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedTableColumnConfig';
import type {
  TAnalyticsNonSerializableTableConfig,
  TAnalyticsSerializableTableConfig,
} from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedTableConfig';
import type { ItemMonetizationApiClient } from '@modules/experience-monetization/context/ItemMonetizationClientProvider';
import {
  baseAdInstanceNameDataColumnConfig,
  baseAdPlacementDataColumnConfig,
  baseTableConfigForAdInstanceName,
  baseTableConfigForAdPlacement,
} from './baseConfigs';
import configConstants, {
  ImmersiveImageTableViewKey,
  ImmersivePortalTableViewKey,
  ImmersiveVideoTableViewKey,
  RewardedVideoTableViewKey,
  RewardItemTableViewKey,
} from './configConstants';
import { NO_REWARD_ID } from './managedRewardedChartConfigs';
import makeRewardItemColumn from './rewardItemColumn';

const immersiveVideoTableConfig = {
  ...baseTableConfigForAdInstanceName,
  tableKey: ImmersiveVideoTableViewKey,
  dataColumns: [
    {
      key: 'ImmersiveVideoViews',
      metric: RAQIV2Metric.AdsPublisherReportingImmersiveVideoViews,
      ...baseAdInstanceNameDataColumnConfig,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      key: 'ImmersiveVideoEarnings',
      metric: RAQIV2Metric.AdsPublisherReportingTotalRevenueRobux,
      isComparisonDataShown: true,
      overrides: {
        breakdown: {
          override: [RAQIV2Dimension.AdInstanceName],
        },
        filter: {
          intersect: [
            {
              dimension: RAQIV2Dimension.AdFormat,
              values: [RAQIV2AdFormat.ImmersiveVideo],
            },
          ],
        },
        granularity: { override: RAQIV2MetricGranularity.None },
      },
    } as const satisfies TAnalyticsMetricTableColumnConfig,
  ],
  titleKey: configConstants.ImmersiveVideoOverviewTableTitleKey,
  definitionTooltipKey: configConstants.ImmersiveVideoOverviewTableDescriptionKey,
} as const satisfies TAnalyticsSerializableTableConfig;

const immersiveImageTableConfig = {
  ...baseTableConfigForAdInstanceName,
  tableKey: ImmersiveImageTableViewKey,
  dataColumns: [
    {
      ...baseAdInstanceNameDataColumnConfig,
      key: 'ImmersiveImageImpressions',
      metric: RAQIV2Metric.AdsPublisherReportingDisplayAdImpressions,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      ...baseAdInstanceNameDataColumnConfig,
      key: 'ImmersiveImageEarnings',
      metric: RAQIV2Metric.AdsPublisherReportingImmersiveDisplayRevenue,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      ...baseAdInstanceNameDataColumnConfig,
      key: 'ImmersiveImageEPM',
      metric: RAQIV2Metric.AdsPublisherReportingImmersiveDisplayRobuxEpm,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
  ],
  titleKey: configConstants.ImmersiveImageOverviewTableTitleKey,
  definitionTooltipKey: configConstants.ImmersiveImageOverviewTableDescriptionKey,
} as const satisfies TAnalyticsSerializableTableConfig;

const immersivePortalTableConfig = {
  ...baseTableConfigForAdInstanceName,
  tableKey: ImmersivePortalTableViewKey,
  dataColumns: [
    {
      ...baseAdInstanceNameDataColumnConfig,
      key: 'PortalTeleports',
      metric: RAQIV2Metric.AdsPublisherReportingTotalTeleports,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      ...baseAdInstanceNameDataColumnConfig,
      key: 'PortalEarnings',
      metric: RAQIV2Metric.AdsPublisherReportingPortalRevenueRobux,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      ...baseAdInstanceNameDataColumnConfig,
      key: 'PortalEarningsPerTeleport',
      metric: RAQIV2Metric.AdsPublisherReportingRobuxEpt,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
  ],
  titleKey: configConstants.ImmersivePortalOverviewTableTitleKey,
  definitionTooltipKey: configConstants.ImmersivePortalOverviewTableDescriptionKey,
} as const satisfies TAnalyticsSerializableTableConfig;

const rewardedVideoTableConfig = {
  ...baseTableConfigForAdPlacement,
  tableKey: RewardedVideoTableViewKey,
  dataColumns: [
    {
      ...baseAdPlacementDataColumnConfig,
      key: 'RewardedVideoImpressions',
      metric: RAQIV2Metric.AdsPublisherReportingVideo2DImpressions,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      ...baseAdPlacementDataColumnConfig,
      key: 'RewardedVideoRewards',
      metric: RAQIV2Metric.AdsPublisherReportingVideo2DRewards,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      ...baseAdPlacementDataColumnConfig,
      key: 'RewardedVideoEarnings',
      metric: RAQIV2Metric.AdsPublisherReportingVideo2DRevenueRobux,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
    {
      key: 'RewardedVideoEPM',
      metric: RAQIV2Metric.AdsPublisherReportingVideo2DRobuxEpm,
      ...baseAdPlacementDataColumnConfig,
    } as const satisfies TAnalyticsMetricTableColumnConfig,
  ],
  titleKey: configConstants.RewardedVideoOverviewTableTitleKey,
  definitionTooltipKey: configConstants.RewardedVideoOverviewTableDescriptionKey,
} as const satisfies TAnalyticsSerializableTableConfig;

export type RewardItemTableColumnTitles = {
  opportunity: string;
  clicks: string;
  ctr: string;
  rewards: string;
};

// Every column filters to the product type's reward items, which keeps out the
// rows logged without a reward id that would otherwise show as an "Unknown"
// reward item. See `makeRewardItemCtrChartConfig` for the empty-set sentinel.
const makeRewardItemDataColumnConfig = (rewardIds: readonly string[]) =>
  ({
    overrides: {
      breakdown: {
        override: [RAQIV2Dimension.AdRewardId],
      },
      filter: {
        intersect: [
          {
            dimension: RAQIV2Dimension.AdRewardId,
            values: rewardIds.length > 0 ? [...rewardIds] : [NO_REWARD_ID],
          },
        ],
      },
      granularity: { override: RAQIV2MetricGranularity.None },
    },
  }) as const satisfies Partial<TAnalyticsMetricTableColumnConfig>;

// Play with Reward funnel per reward item. Opportunity is fills and clicks are
// impressions: the Play with Reward impression only fires once the player picks
// the reward, so impressions / fills is the CTR (see `ClickThroughRateTitleKey`).
//
// Not serializable because the reward item column hydrates developer product
// names client-side, so the auto-generated label column, which would show the
// raw reward id, is hidden in its favor. The title and column titles are
// translated strings because they are not registered yet, and the design's
// funnel names differ from the metrics' own labels.
export const makeRewardItemTableConfig = ({
  universeId,
  client,
  title,
  columnTitles,
  rewardIds,
}: {
  universeId: number;
  client: ItemMonetizationApiClient;
  title: FormattedText;
  columnTitles: RewardItemTableColumnTitles;
  rewardIds: readonly string[];
}) => {
  const dataColumnConfig = makeRewardItemDataColumnConfig(rewardIds);
  return {
    type: AnalyticsComponentType.Table,
    tableKey: RewardItemTableViewKey,
    titleKey: configConstants.TopRewardItemsTableTitleKey,
    titleLabel: title,
    definitionTooltipKey: configConstants.TopRewardItemsTableDescriptionKey,
    tableConfig: {
      stickyHeader: true,
      stickyFirstColumn: true,
      hover: true,
      defaultActiveSort: 'RewardItemOpportunity',
    },
    breakdowns: [RAQIV2Dimension.AdRewardId],
    hideBreakdownLabelColumns: true,
    pagination: { pageSizeOptions: [10, 20, 50], initialPageSize: 10 },
    dataColumns: [
      makeRewardItemColumn(universeId, client),
      {
        ...dataColumnConfig,
        key: 'RewardItemOpportunity',
        metric: RAQIV2Metric.AdsPublisherReportingVideo2DFills,
        titleOverride: columnTitles.opportunity,
      },
      {
        ...dataColumnConfig,
        key: 'RewardItemClicks',
        metric: RAQIV2Metric.AdsPublisherReportingVideo2DImpressions,
        titleOverride: columnTitles.clicks,
      },
      {
        ...dataColumnConfig,
        key: 'RewardItemCtr',
        metric: RAQIV2Metric.AdsPublisherReportingVideo2DConversionRate,
        titleOverride: columnTitles.ctr,
      },
      {
        ...dataColumnConfig,
        key: 'RewardItemRewards',
        metric: RAQIV2Metric.AdsPublisherReportingVideo2DRewards,
        titleOverride: columnTitles.rewards,
      },
    ],
  } as const satisfies TAnalyticsNonSerializableTableConfig;
};

export default {
  immersiveVideoTableConfig,
  immersiveImageTableConfig,
  immersivePortalTableConfig,
  rewardedVideoTableConfig,
};
