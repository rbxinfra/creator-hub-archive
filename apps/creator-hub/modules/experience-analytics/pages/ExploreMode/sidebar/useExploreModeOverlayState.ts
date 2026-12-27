import { useEffect, useMemo } from 'react';
import { alignToUTCMidnight } from '@modules/charts-generic/utils/datePickerUtilities';
import type { OverlayOption } from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorOverlaysControl';
import type { BenchmarkOverlayType } from '@modules/experience-analytics-shared/hooks/useAnalyticsBenchmarks';
import useAvailableBenchmarkTypes from '@modules/experience-analytics-shared/hooks/useAvailableBenchmarkTypes';
import {
  ChartOverlay,
  type ChartOverlays,
  type OverlayType,
} from '@modules/experience-analytics-shared/types/RAQIV2ChartSpec';
import getOverlayAvailability, {
  type OverlayAvailability,
} from '@modules/experience-analytics-shared/utils/getOverlayAvailability';
import type { ExploreControlledOverlayState } from './exploreControlledChartConfiguratorState';
import type { ExploreModeQueryParamsOptions } from './useExploreControlledChartConfiguratorCoreUrlSync';

type UseExploreModeOverlayStateArgs = {
  readonly dateRangeBundleStartDate: Date;
  readonly dateRangeBundleMinStartDate: Date;
  readonly overlayState: ExploreControlledOverlayState;
  readonly benchmarkEligibilitySpec: Parameters<typeof getOverlayAvailability>[0];
  readonly isActiveMetricComputed: boolean;
  readonly selectedChartType: Parameters<typeof getOverlayAvailability>[1]['chartType'];
  readonly hasQuota: boolean;
  readonly hasBreakdown: boolean;
  readonly setBenchmarkOverlayType: (benchmarkType: BenchmarkOverlayType | null) => void;
  readonly setComparisonCustomStartDate: (
    comparisonCustomStartDate: ExploreControlledOverlayState['comparisonCustomStartDate'],
    options?: ExploreModeQueryParamsOptions,
  ) => void;
};

export default function useExploreModeOverlayState({
  dateRangeBundleStartDate,
  dateRangeBundleMinStartDate,
  overlayState,
  benchmarkEligibilitySpec,
  isActiveMetricComputed,
  selectedChartType,
  hasQuota,
  hasBreakdown,
  setBenchmarkOverlayType,
  setComparisonCustomStartDate,
}: UseExploreModeOverlayStateArgs) {
  const {
    overlayOption: overlayOptionRaw,
    benchmarkType: benchmarkOverlayType,
    comparisonOffset,
    comparisonCustomStartDate: comparisonCustomStartDateFromUrl,
  } = overlayState;

  const comparisonCustomStartDate = useMemo(() => {
    if (!comparisonCustomStartDateFromUrl) {
      return undefined;
    }
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const minTime = alignToUTCMidnight(dateRangeBundleMinStartDate).getTime();
    const maxTime = alignToUTCMidnight(
      new Date(dateRangeBundleStartDate.getTime() - ONE_DAY_MS),
    ).getTime();
    if (maxTime < minTime) {
      return undefined;
    }
    const rawTime = comparisonCustomStartDateFromUrl.getTime();
    if (rawTime >= minTime && rawTime <= maxTime) {
      return alignToUTCMidnight(comparisonCustomStartDateFromUrl);
    }
    return new Date(Math.min(maxTime, Math.max(minTime, rawTime)));
  }, [comparisonCustomStartDateFromUrl, dateRangeBundleMinStartDate, dateRangeBundleStartDate]);

  const overlayAvailability = useMemo(
    () =>
      getOverlayAvailability(benchmarkEligibilitySpec, {
        isComputedMetric: isActiveMetricComputed,
        chartType: selectedChartType,
        hasQuota,
        hasBreakdown,
      }),
    [benchmarkEligibilitySpec, hasBreakdown, hasQuota, isActiveMetricComputed, selectedChartType],
  );
  const {
    availableBenchmarkTypes,
    isLoading: isBenchmarksLoading,
    hasAnyBenchmarkData,
  } = useAvailableBenchmarkTypes(
    overlayAvailability.benchmark.applicable ? benchmarkEligibilitySpec : null,
  );

  const effectiveOverlayAvailability = useMemo<OverlayAvailability>(() => {
    if (
      overlayAvailability.benchmark.applicable &&
      !overlayAvailability.benchmark.disabled &&
      !isBenchmarksLoading &&
      !hasAnyBenchmarkData
    ) {
      return {
        ...overlayAvailability,
        benchmark: {
          applicable: true,
          disabled: true,
          reason: 'noBenchmarkData',
        },
      } satisfies OverlayAvailability;
    }
    return overlayAvailability;
  }, [hasAnyBenchmarkData, isBenchmarksLoading, overlayAvailability]);

  useEffect(() => {
    if (
      comparisonCustomStartDateFromUrl?.getTime() === comparisonCustomStartDate?.getTime() ||
      (!comparisonCustomStartDateFromUrl && !comparisonCustomStartDate)
    ) {
      return;
    }
    setComparisonCustomStartDate(comparisonCustomStartDate, { skipHistory: true });
  }, [comparisonCustomStartDate, comparisonCustomStartDateFromUrl, setComparisonCustomStartDate]);

  // The creator picked benchmarks and the chart can request them. Unlike `overlayOption`, this
  // doesn't drop out when the benchmark response is empty, which is what a delay looks like.
  const isBenchmarkRequested =
    overlayOptionRaw === 'benchmarks' &&
    overlayAvailability.benchmark.applicable &&
    !overlayAvailability.benchmark.disabled;

  const overlayOption: OverlayOption = useMemo(() => {
    if (overlayOptionRaw === 'none') {
      return 'none';
    }
    const statusMap = {
      benchmarks: effectiveOverlayAvailability.benchmark,
      'period-over-period': effectiveOverlayAvailability.comparison,
      quota: effectiveOverlayAvailability.quota,
    } as Record<string, (typeof effectiveOverlayAvailability)[OverlayType] | undefined>;
    const status = statusMap[overlayOptionRaw];
    if (status && (!status.applicable || status.disabled)) {
      return 'none';
    }
    return overlayOptionRaw;
  }, [effectiveOverlayAvailability, overlayOptionRaw]);

  useEffect(() => {
    if (overlayOption !== 'benchmarks' || benchmarkOverlayType === null) {
      return;
    }
    if (!availableBenchmarkTypes.includes(benchmarkOverlayType)) {
      setBenchmarkOverlayType(null);
    }
  }, [availableBenchmarkTypes, benchmarkOverlayType, overlayOption, setBenchmarkOverlayType]);

  const overlayChartOptions: ChartOverlays = useMemo(() => {
    switch (overlayOption) {
      case 'benchmarks':
        return [ChartOverlay.benchmark(benchmarkOverlayType ?? undefined)];
      case 'period-over-period':
        return [
          ChartOverlay.comparison({
            relativeOffset: comparisonOffset,
            customStartDate: comparisonCustomStartDate,
          }),
        ];
      case 'quota':
      case 'none':
      default:
        return [];
    }
  }, [benchmarkOverlayType, comparisonCustomStartDate, comparisonOffset, overlayOption]);

  return {
    availableBenchmarkTypes,
    comparisonCustomStartDate,
    effectiveOverlayAvailability,
    isBenchmarkRequested,
    isBenchmarksLoading,
    overlayChartOptions,
    overlayOption,
  };
}
