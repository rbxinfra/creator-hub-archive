'use memo';

import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import {
  isRotraceMetricEnabled as isRotraceMetricEnabledFlag,
  isTelemetryMigrationEnabled as isTelemetryMigrationEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import { isBadgeServiceAnalyticsEnabled as isBadgeServiceAnalyticsEnabledFlag } from '@generated/flags/extendedServices';
import { enableExperienceLaunchTimeChart } from '@generated/flags/gameEngineStreaming';
import type { TimeSeriesAnnotation } from '@modules/charts-generic/charts/types/Annotations';
import type { AnalyticsSearchParams } from '@modules/charts-generic/utils/analyticsUrlBuilder';
import { AnnotationType } from '@modules/clients/analytics';
import { isValidArrayEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { isChartConfiguratorSupportedChartType } from '../chartConfigurator/ChartConfiguratorChartTypes';
import { getChartConfiguratorDimensions } from '../chartConfigurator/ChartConfiguratorDimensions';
import getEnabledExploreModeMetrics from '../chartConfigurator/getEnabledChartConfiguratorMetrics';
import resolveChartConfiguratorComputedMetricSources, {
  isComputedMetricAllowedForChartConfigurator,
} from '../chartConfigurator/resolveChartConfiguratorComputedMetricSources';
import {
  getFirstMetricFromPredefinedChart,
  getChartTypeFromPredefinedChart,
  getExecutionMetricFromPredefinedChart,
} from '../constants/RAQIV2PredefinedChartConfig';
import { useExperienceAnalyticsCurrentAnnotationsBundle } from '../context/ExperienceAnalyticsCurrentAnnotationsBundleProvider';
import { useUniverseResource } from '../hooks/useChartResourceProvider';
import { isComputedMetric } from '../types/ComputedMetric';
import type ExploreNavigationTarget from './ExploreNavigationTarget';
import getExploreModeUrlParams, { getExploreTableUrlParams } from './getExploreModeUrlParams';
import useCurrentChartContext from './useCurrentChartContext';

const useExploreModeUrlParams = (
  target: ExploreNavigationTarget | null,
  /**
   * The chart's currently-visible annotations (i.e. the post-filter set
   * actually rendered on the chart). When the user navigates to Explore
   * Mode from this chart, every visible `ConfiguredAlertIncident`'s
   * `alertId` is forwarded as `?annotation_alertId=...` (repeated query
   * param) so Explore Mode opens with the same alerts pre-pinned in its
   * `Alerts` cascading sub-menu.
   */
  visibleTimeSeriesAnnotations?: readonly TimeSeriesAnnotation[],
): AnalyticsSearchParams | null => {
  const preset = target?.kind === 'chart' ? target.preset : null;
  const chartContextOverride = target?.kind === 'chart' ? target.context : undefined;
  const resource = useUniverseResource();
  const { ready: isRotraceMetricReady, value: isRotraceMetricEnabledValue } = useFlag(
    isRotraceMetricEnabledFlag,
    {
      universeId: resource.id ?? 0,
    },
  );
  const { ready: isTelemetryMigrationReady, value: isTelemetryMigrationEnabledValue } = useFlag(
    isTelemetryMigrationEnabledFlag,
    { universeId: resource.id ?? 0 },
  );
  const {
    ready: isExperienceLaunchTimeChartReady,
    value: isExperienceLaunchTimeChartEnabledValue,
  } = useFlag(enableExperienceLaunchTimeChart, { universeId: resource.id ?? 0 });
  const { ready: isBadgeServiceAnalyticsReady, value: isBadgeServiceAnalyticsEnabledValue } =
    useFlag(isBadgeServiceAnalyticsEnabledFlag);
  const isRotraceMetricEnabled = isRotraceMetricReady && isRotraceMetricEnabledValue;
  const isTelemetryMigrationEnabled = isTelemetryMigrationReady && isTelemetryMigrationEnabledValue;
  const isExperienceLaunchTimeChartEnabled =
    isExperienceLaunchTimeChartReady && isExperienceLaunchTimeChartEnabledValue;
  const isBadgeServiceAnalyticsEnabled =
    isBadgeServiceAnalyticsReady && isBadgeServiceAnalyticsEnabledValue;
  const allowedMetrics = useMemo(
    () =>
      getEnabledExploreModeMetrics({
        isBadgeServiceAnalyticsEnabled,
        isExperienceLaunchTimeChartEnabled,
        isRotraceMetricEnabled,
        isTelemetryMigrationEnabled,
      }),
    [
      isBadgeServiceAnalyticsEnabled,
      isExperienceLaunchTimeChartEnabled,
      isRotraceMetricEnabled,
      isTelemetryMigrationEnabled,
    ],
  );
  const featureFlagsFetched =
    isExperienceLaunchTimeChartReady &&
    isRotraceMetricReady &&
    isTelemetryMigrationReady &&
    isBadgeServiceAnalyticsReady;

  const metric = useMemo(() => {
    if (!preset || !featureFlagsFetched) {
      return null;
    }

    const presetMetric = getFirstMetricFromPredefinedChart(preset);
    const executionMetric = getExecutionMetricFromPredefinedChart(preset);
    if (isComputedMetric(executionMetric)) {
      const resolution = resolveChartConfiguratorComputedMetricSources({
        executionMetric,
        fallbackMetric: null,
        allowedMetrics,
      });
      return resolution.hasUnsupportedSourceMetrics
        ? null
        : (resolution.displaySourceMetrics[0] ?? null);
    }
    if (isValidArrayEnumValue(allowedMetrics, presetMetric)) {
      return presetMetric;
    }

    return null;
  }, [allowedMetrics, featureFlagsFetched, preset]);

  const chartType = useMemo(
    () =>
      preset ? getChartTypeFromPredefinedChart(preset, chartContextOverride?.granularity) : null,
    [chartContextOverride, preset],
  );

  const { selectedAnnotationOptions: annotations } =
    useExperienceAnalyticsCurrentAnnotationsBundle();

  const dimensions = useMemo(() => {
    if (!metric) {
      return [];
    }
    const chartConfiguratorDimensions = getChartConfiguratorDimensions();
    return chartConfiguratorDimensions?.[metric] || [];
  }, [metric]);

  const chartContext = useCurrentChartContext({
    resource,
    dimensions,
    metric,
    chartContextOverride,
  });
  const router = useRouter();

  // Project the chart's visible annotations to the alert ids the Explore
  // Mode `Alerts` sub-menu should pre-pin. Stable empty array preserves
  // memo identity when the chart has no visible alert incidents (the most
  // common case) so the outer memo doesn't churn.
  const alertIdsToPreselect = useMemo<readonly string[]>(() => {
    if (!visibleTimeSeriesAnnotations || visibleTimeSeriesAnnotations.length === 0) {
      return [];
    }
    const ids: string[] = [];
    visibleTimeSeriesAnnotations.forEach((annotation) => {
      if (annotation.type === AnnotationType.ConfiguredAlertIncident) {
        ids.push(annotation.alertId);
      }
    });
    return ids;
  }, [visibleTimeSeriesAnnotations]);

  return useMemo(() => {
    if (target?.kind === 'table') {
      if (
        !featureFlagsFetched ||
        target.columns.length === 0 ||
        target.columns.some(
          (column) =>
            column.metric === null ||
            (column.type === 'formula'
              ? !isComputedMetricAllowedForChartConfigurator({
                  computedMetric: column.metric,
                  allowedMetrics,
                })
              : !allowedMetrics.includes(column.metric)),
        )
      ) {
        return null;
      }
      return getExploreTableUrlParams({
        target,
        annotationOptions: annotations,
        routerForReferrerParam: router,
      });
    }
    if (!preset || !metric || !chartType || !isChartConfiguratorSupportedChartType(chartType)) {
      return null;
    }
    return getExploreModeUrlParams({
      preset,
      chartContext,
      annotationOptions: annotations,
      routerForReferrerParam: router,
      alertIdsToPreselect,
      chartContextIsResolved: target?.kind === 'chart' && target.contextIsResolved,
    });
  }, [
    annotations,
    chartContext,
    chartType,
    metric,
    preset,
    router,
    alertIdsToPreselect,
    target,
    featureFlagsFetched,
    allowedMetrics,
  ]);
};
export default useExploreModeUrlParams;
