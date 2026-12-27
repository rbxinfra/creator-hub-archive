import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2IsNewUser,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import type RAQIV2ChartSpec from '@modules/experience-analytics-shared/types/RAQIV2ChartSpec';
import computeRAQIV2SpecOverride from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
import type { SpecOverride } from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
import { calculateDatesFromRangeType } from '@modules/experience-analytics-shared/utils/dateRangeUtils';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export enum WatchlistExperienceTileMetricKeys {
  dau = 'dau',
  newUsers = 'newUsers',
  averagePlaytimePerDau = 'averagePlaytimePerDau',
  d1Retention = 'd1Retention',
  dailyRevenue = 'dailyRevenue',
}

export const WatchlistExperienceTileMetricsOrder = [
  WatchlistExperienceTileMetricKeys.dau,
  WatchlistExperienceTileMetricKeys.newUsers,
  WatchlistExperienceTileMetricKeys.averagePlaytimePerDau,
  WatchlistExperienceTileMetricKeys.d1Retention,
  WatchlistExperienceTileMetricKeys.dailyRevenue,
];

export const WatchlistExperienceTileMetricTranslationKeys: Record<
  WatchlistExperienceTileMetricKeys,
  TranslationKey
> = {
  [WatchlistExperienceTileMetricKeys.dau]: translationKey(
    'Title.DAU',
    TranslationNamespace.Analytics,
  ),
  [WatchlistExperienceTileMetricKeys.newUsers]: translationKey(
    'Title.NewUsers',
    TranslationNamespace.Analytics,
  ),
  [WatchlistExperienceTileMetricKeys.averagePlaytimePerDau]: translationKey(
    'Title.AveragePlayTimePerDAU',
    TranslationNamespace.Analytics,
  ),
  [WatchlistExperienceTileMetricKeys.d1Retention]: translationKey(
    'Title.D1Retention',
    TranslationNamespace.Analytics,
  ),
  [WatchlistExperienceTileMetricKeys.dailyRevenue]: translationKey(
    'Title.Robux',
    TranslationNamespace.Analytics,
  ),
};

type MetricConfig = {
  metric: TRAQIV2NumericUIMetric;
  overrides?: SpecOverride;
};

export const WatchlistExperienceTileMetricKeyConfig: Record<
  WatchlistExperienceTileMetricKeys,
  MetricConfig
> = {
  [WatchlistExperienceTileMetricKeys.dau]: {
    metric: RAQIV2Metric.DailyActiveUsers,
  },
  [WatchlistExperienceTileMetricKeys.newUsers]: {
    metric: RAQIV2Metric.DailyActiveUsers,
    overrides: {
      filter: {
        override: [
          {
            dimension: RAQIV2Dimension.IsNewUser,
            values: [RAQIV2IsNewUser.New],
          },
        ],
      },
    },
  },
  [WatchlistExperienceTileMetricKeys.averagePlaytimePerDau]: {
    metric: RAQIV2Metric.AveragePlayTimeMinutesPerDAU,
  },
  [WatchlistExperienceTileMetricKeys.d1Retention]: {
    metric: RAQIV2Metric.ForwardD1Retention,
  },
  [WatchlistExperienceTileMetricKeys.dailyRevenue]: {
    metric: RAQIV2Metric.DailyRevenue,
  },
};

export type WatchlistMetricsQueryInput = {
  universeId: number;
  startDate: Date;
  endDate: Date;
};

export const getWatchlistMetricsRange = (requestTime: Date) =>
  calculateDatesFromRangeType({
    rangeType: RAQIV2DateRangeType.Last7Days,
    maxEndDate: requestTime,
    minStartDate: requestTime,
  });

export type WatchlistMetricSpecs = Readonly<
  Record<WatchlistExperienceTileMetricKeys, RAQIV2ChartSpec>
>;

export const getWatchlistMetricSpecs = ({
  universeId,
  startDate,
  endDate,
}: WatchlistMetricsQueryInput): WatchlistMetricSpecs => {
  const specFor = (key: WatchlistExperienceTileMetricKeys) => {
    const { metric, overrides } = WatchlistExperienceTileMetricKeyConfig[key];
    const spec: RAQIV2ChartSpec = {
      resource: { type: ChartResourceType.Universe, id: universeId },
      metric,
      timeSpec: {
        rangeType: RAQIV2DateRangeType.Last7Days,
        startTime: startDate,
        endTime: endDate,
      },
      // TODO: https://roblox.atlassian.net/browse/DSA-3817
      // use granularity None once we can get comparison date from it
      granularity: RAQIV2MetricGranularity.OneDay,
      // The watchlist tiles should not share a time axis since retention cards are shifted.
      timeAxisBounds: null,
    };
    return computeRAQIV2SpecOverride(spec, overrides ?? {});
  };
  const keys = WatchlistExperienceTileMetricKeys;
  return {
    [keys.dau]: specFor(keys.dau),
    [keys.newUsers]: specFor(keys.newUsers),
    [keys.averagePlaytimePerDau]: specFor(keys.averagePlaytimePerDau),
    [keys.d1Retention]: specFor(keys.d1Retention),
    [keys.dailyRevenue]: specFor(keys.dailyRevenue),
  };
};
