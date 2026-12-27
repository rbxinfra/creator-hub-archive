'use memo';

import { useCallback, useMemo } from 'react';
import {
  RAQIV2AbuseChannel,
  RAQIV2AcquisitionSource,
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import {
  getAnalyticsBenchmarkObjective,
  type AnalyticsBenchmarkObjective,
  type AnalyticsBenchmarkQuery,
} from '@modules/clients/analytics';
import { AnalyticsBenchmarkType } from '@modules/clients/analytics';
import type {
  QueryBenchmarkResult,
  BreakdownFilter,
} from '@modules/clients/analytics/analyticsBenchmark';
import {
  convertToTL7RAQIV2Metric,
  AnalyticsBenchmarkMetric,
} from '@modules/clients/analytics/analyticsBenchmark';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  isNumericUIMetric,
  type TRAQIV2NumericUIMetric,
} from '../constants/AnalyticsMetricDisplayConfig';
import { BenchmarkType } from '../constants/BenchmarkType';
import { toBenchmarkBannerTarget, type TBenchmarkBannerTarget } from '../constants/statusConfig';
import { useCachedAnalyticsBenchmark } from '../context/AnalyticsBenchmarkProvider';
import { useRequestedBenchmarkBannerTargets } from '../context/RequestedBenchmarkBannerTargetsContext';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import { getBenchmarkRequestIdentityFromMetricLike } from '../utils/metricLikeSemantics';
import { snapToLatestEndTime, snapToLatestStartTime } from '../utils/snapToLatestTimestep';
import useApiRequest from './useApiRequest';

type BenchmarkMetric = AnalyticsBenchmarkQuery['metric'];
export type BenchmarkOverlayType = BenchmarkType.Genre | BenchmarkType.Similarity;

const OrderedBenchmarkOverlayTypes: readonly BenchmarkOverlayType[] = [
  BenchmarkType.Genre,
  BenchmarkType.Similarity,
];

export const mapApiBenchmarkTypeToOverlayType = (
  benchmarkType: AnalyticsBenchmarkType | undefined,
): BenchmarkOverlayType | null => {
  if (benchmarkType === AnalyticsBenchmarkType.Genre) {
    return BenchmarkType.Genre;
  }
  if (benchmarkType === AnalyticsBenchmarkType.Similarity) {
    return BenchmarkType.Similarity;
  }
  return null;
};

const mapOverlayTypeToApiBenchmarkType = (
  overlayType: BenchmarkOverlayType | undefined,
): AnalyticsBenchmarkType | undefined => {
  if (overlayType === BenchmarkType.Genre) {
    return AnalyticsBenchmarkType.Genre;
  }
  if (overlayType === BenchmarkType.Similarity) {
    return AnalyticsBenchmarkType.Similarity;
  }
  return undefined;
};

export const getAvailableBenchmarkTypesFromResult = (
  benchmarkResult: QueryBenchmarkResult | null,
): readonly BenchmarkOverlayType[] => {
  if (!benchmarkResult?.values?.length) {
    return [];
  }
  const availableBenchmarkTypes = new Set<BenchmarkOverlayType>();
  benchmarkResult.values.forEach((series) => {
    series?.dataPoints?.forEach((dataPoint) => {
      const benchmarkType = mapApiBenchmarkTypeToOverlayType(dataPoint?.metadata?.benchmarkType);
      if (benchmarkType) {
        availableBenchmarkTypes.add(benchmarkType);
      }
    });
  });
  return OrderedBenchmarkOverlayTypes.filter((benchmarkType) =>
    availableBenchmarkTypes.has(benchmarkType),
  );
};

export const filterBenchmarkResultByType = (
  benchmarkResult: QueryBenchmarkResult | null,
  benchmarkType: BenchmarkOverlayType | undefined,
): QueryBenchmarkResult | null => {
  if (!benchmarkResult || !benchmarkType) {
    return benchmarkResult;
  }
  const filteredValues =
    benchmarkResult.values?.flatMap((series) => {
      if (!series) {
        return [];
      }
      const filteredDataPoints =
        series.dataPoints?.filter(
          (dataPoint) =>
            mapApiBenchmarkTypeToOverlayType(dataPoint?.metadata?.benchmarkType) === benchmarkType,
        ) ?? [];
      if (filteredDataPoints.length === 0) {
        return [];
      }
      return [{ ...series, dataPoints: filteredDataPoints }];
    }) ?? [];
  return {
    ...benchmarkResult,
    values: filteredValues,
  };
};

const hasBenchmarkType = (
  benchmarkResult: QueryBenchmarkResult | null,
  benchmarkType: BenchmarkOverlayType,
): boolean =>
  benchmarkResult?.values?.some((series) =>
    series?.dataPoints?.some(
      (dataPoint) =>
        mapApiBenchmarkTypeToOverlayType(dataPoint?.metadata?.benchmarkType) === benchmarkType,
    ),
  ) ?? false;

const isAnyValidApiBenchmarkType = (benchmarkType: AnalyticsBenchmarkType | undefined): boolean =>
  Boolean(benchmarkType && benchmarkType !== AnalyticsBenchmarkType.Invalid);

export const hasAnyBenchmarks = (benchmarkResult: QueryBenchmarkResult | null): boolean =>
  benchmarkResult?.values?.some((series) =>
    series?.dataPoints?.some((dataPoint) =>
      isAnyValidApiBenchmarkType(dataPoint?.metadata?.benchmarkType),
    ),
  ) ?? false;
type BenchmarkMetricMappingConfig = Partial<
  Record<
    TRAQIV2NumericUIMetric,
    {
      defaultMetric?: BenchmarkMetric;
      filterMapping?: {
        dimension: RAQIV2Dimension;
        benchmarkMetricByFilterValue: Partial<Record<string, BenchmarkMetric>>;
      };
    }
  >
>;

// Should we move this to config??
const BenchmarkMetricMapping: BenchmarkMetricMappingConfig = {
  [RAQIV2Metric.UniqueAbuseReportSubmittersPer1000PlaytimeHours]: {
    defaultMetric: convertToTL7RAQIV2Metric(
      RAQIV2Metric.UniqueAbuseReportSubmittersPer1000PlaytimeHours,
    ),
  },

  [RAQIV2Metric.SourceCountRatioKpi]: {
    filterMapping: {
      dimension: RAQIV2Dimension.CreatorRewardsDailySource,
      benchmarkMetricByFilterValue: {
        DailyEngagements: AnalyticsBenchmarkMetric.DailyRewardedActiveSpendersPercentage,
        Signups: AnalyticsBenchmarkMetric.RewardedSignupsPercentage,
        Reactivations: AnalyticsBenchmarkMetric.RewardedReactivationsPercentage,
      },
    },
  },
};

export const getBenchmarkMetricByFilter = (
  spec: RAQIV2ChartSpec,
  benchmarkMetricMappingConfig: BenchmarkMetricMappingConfig = BenchmarkMetricMapping,
): BenchmarkMetric | null => {
  const requestIdentity = getBenchmarkRequestIdentityFromMetricLike(spec.metric);
  if (!requestIdentity || !isNumericUIMetric(requestIdentity.metric)) {
    return null;
  }
  const filterMapping = benchmarkMetricMappingConfig[requestIdentity.metric]?.filterMapping;
  if (!filterMapping || spec.filter?.length !== 1) {
    return null;
  }

  const [filter] = spec.filter;
  if (filter.dimension !== filterMapping.dimension || filter.values.length !== 1) {
    return null;
  }

  return filterMapping.benchmarkMetricByFilterValue[filter.values[0]] ?? null;
};

const getBenchmarkMetric = (
  spec: RAQIV2ChartSpec,
  benchmarkMetricMappingConfig: BenchmarkMetricMappingConfig = BenchmarkMetricMapping,
): BenchmarkMetric | null => {
  const requestIdentity = getBenchmarkRequestIdentityFromMetricLike(spec.metric);
  if (!requestIdentity || !isNumericUIMetric(requestIdentity.metric)) {
    return null;
  }
  return (
    getBenchmarkMetricByFilter(spec, benchmarkMetricMappingConfig) ??
    benchmarkMetricMappingConfig[requestIdentity.metric]?.defaultMetric ??
    null
  );
};

// Exported for testing
export const allowBenchmarks = (spec: RAQIV2ChartSpec) => {
  const requestIdentity = getBenchmarkRequestIdentityFromMetricLike(spec.metric);
  if (!requestIdentity) {
    return false;
  }
  if (spec.breakdown?.length || spec.granularity !== RAQIV2MetricGranularity.OneDay) {
    return false;
  }

  if (spec.resource.type !== ChartResourceType.Universe) {
    return false;
  }

  const benchmarkMetric = requestIdentity.metric;

  if (
    benchmarkMetric === RAQIV2Metric.EndToEndCVR ||
    benchmarkMetric === RAQIV2Metric.QualifiedEndToEndCVR
  ) {
    return (
      spec.filter?.length === 1 &&
      spec.filter[0].values.length === 1 &&
      // The UI filter may contain enum values despite its generic string typing.
      // oxlint-disable-next-line typescript/no-unnecessary-type-conversion
      String(spec.filter[0].values[0]) === String(RAQIV2AcquisitionSource.HomeRecommendation)
    );
  }

  if (benchmarkMetric === RAQIV2Metric.UniqueAbuseReportSubmittersPer1000PlaytimeHours) {
    return (
      !spec.filter?.length ||
      (spec.filter?.length === 1 &&
        spec.filter[0].dimension === RAQIV2Dimension.AbuseChannel &&
        spec.filter[0].values.length === 1 &&
        isValidEnumValue(RAQIV2AbuseChannel, spec.filter[0].values[0]))
    );
  }

  if (getBenchmarkMetricByFilter(spec)) {
    return true;
  }

  return !spec.filter?.length;
};

const getBenchmarkFilter = (spec: RAQIV2ChartSpec): BreakdownFilter[] | undefined => {
  const requestIdentity = getBenchmarkRequestIdentityFromMetricLike(spec.metric);
  if (!requestIdentity) {
    return undefined;
  }
  const filter: BreakdownFilter[] = [];
  if (
    requestIdentity.metric === RAQIV2Metric.UniqueAbuseReportSubmittersPer1000PlaytimeHours &&
    spec.filter?.length === 1 &&
    spec.filter[0].dimension === RAQIV2Dimension.AbuseChannel &&
    spec.filter[0].values.length === 1 &&
    isValidEnumValue(RAQIV2AbuseChannel, spec.filter[0].values[0])
  ) {
    filter.push({
      dimension: RAQIV2Dimension.AbuseChannel,
      value: spec.filter[0].values[0],
    });
  }

  return filter;
};

type BenchmarkRequest = {
  query: AnalyticsBenchmarkQuery;
  /**
   * Targets for benchmark-only status banners. Both the UI metric and the metric the benchmark
   * is published under, which differ for mapped metrics, so a config can name either.
   */
  bannerTargets: readonly TBenchmarkBannerTarget[];
};

const getBenchmarkRequest = (spec: RAQIV2ChartSpec): BenchmarkRequest | null => {
  const requestIdentity = getBenchmarkRequestIdentityFromMetricLike(spec.metric);
  if (!requestIdentity) {
    return null;
  }
  if (!allowBenchmarks(spec)) {
    // We don't support benchmarks for filtered or breakdown charts
    return null;
  }

  const specialMetric = getBenchmarkMetric(spec);
  const metric = specialMetric ?? requestIdentity.metric;

  return {
    query: {
      startTime: snapToLatestStartTime(spec.timeSpec.startTime, spec.granularity),
      endTime: snapToLatestEndTime(spec.timeSpec.endTime, spec.granularity),
      metric,
      resourceType: spec.resource.type,
      resourceId: spec.resource.id.toString(),
      filter: getBenchmarkFilter(spec),
      percentiles: spec.benchmarkPercentiles,
      ...(specialMetric || requestIdentity.benchmarkVariantId == null
        ? {}
        : { benchmarkVariantId: requestIdentity.benchmarkVariantId }),
    },
    bannerTargets: [
      ...new Set([requestIdentity.metric, metric].map((m) => toBenchmarkBannerTarget(m))),
    ],
  };
};

export const getBenchmarkQuery = (spec: RAQIV2ChartSpec): AnalyticsBenchmarkQuery | null =>
  getBenchmarkRequest(spec)?.query ?? null;

/**
 * Targets for the benchmark comparison the chart would request for `spec`, empty when it can't
 * request one. See {@link BenchmarkRequest.bannerTargets}.
 */
export const getBenchmarkBannerTargets = (
  spec: RAQIV2ChartSpec,
): readonly TBenchmarkBannerTarget[] => getBenchmarkRequest(spec)?.bannerTargets ?? [];

const noBannerTargets: readonly TBenchmarkBannerTarget[] = [];

export const useAnalyticsBenchmarks = (
  spec: RAQIV2ChartSpec | null,
  benchmarkType?: BenchmarkType,
): {
  data: QueryBenchmarkResult | null;
  objective: AnalyticsBenchmarkObjective;
  hasBenchmarks: boolean;
  hasSimilarityBenchmarks: boolean;
} => {
  const benchmarkOverlayType: BenchmarkOverlayType | undefined =
    benchmarkType === BenchmarkType.Genre || benchmarkType === BenchmarkType.Similarity
      ? benchmarkType
      : undefined;

  const apiBenchmarkType = mapOverlayTypeToApiBenchmarkType(benchmarkOverlayType);

  const benchmarkRequest = useMemo(() => (spec ? getBenchmarkRequest(spec) : null), [spec]);

  const analyticsBenchmarkRequest: AnalyticsBenchmarkQuery | null = useMemo(() => {
    if (!benchmarkRequest) {
      return null;
    }
    if (apiBenchmarkType) {
      return { ...benchmarkRequest.query, benchmarkType: apiBenchmarkType };
    }
    return benchmarkRequest.query;
  }, [benchmarkRequest, apiBenchmarkType]);

  // Benchmark-only delay banners match while a benchmark is requested, whether or not the
  // response has data: a missing benchmark is what a publishing delay looks like.
  useRequestedBenchmarkBannerTargets(benchmarkRequest?.bannerTargets ?? noBannerTargets);

  const { client } = useCachedAnalyticsBenchmark();

  const makeBenchmarkRequest = useCallback(async () => {
    if (!analyticsBenchmarkRequest) {
      return null;
    }
    return client.query(analyticsBenchmarkRequest);
  }, [analyticsBenchmarkRequest, client]);

  const { data } = useApiRequest(makeBenchmarkRequest);

  return useMemo(() => {
    const benchmarkData = data?.result ?? null;

    // When benchmarkType is specified, the server already returns filtered data.
    // Only apply client-side filtering as a fallback for older backends.
    const resultData =
      benchmarkOverlayType && !apiBenchmarkType
        ? filterBenchmarkResultByType(benchmarkData, benchmarkOverlayType)
        : benchmarkData;

    const hasSimilarityBenchmarks = hasBenchmarkType(resultData, BenchmarkType.Similarity);
    return {
      data: resultData,
      objective: getAnalyticsBenchmarkObjective(data),
      hasSimilarityBenchmarks,
      hasBenchmarks: hasAnyBenchmarks(resultData),
    };
  }, [data, benchmarkOverlayType, apiBenchmarkType]);
};

export default useAnalyticsBenchmarks;
