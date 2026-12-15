'use memo';

import { useCallback, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  RAQIV2APIMetric,
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2UIMetric,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
} from '@rbx/creator-analytics/configured';
import {
  toAnnotationId,
  type TAnnotationId,
  type TimeSeriesAnnotation,
} from '@modules/charts-generic/charts/types/Annotations';
import { BannerCategory } from '@modules/charts-generic/components/StatusBanner';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import { AnnotationType } from '@modules/clients/analytics';
import type {
  AnnotationConfiguration,
  BannerConfiguration,
  ChartWarningConfiguration,
} from '@modules/clients/analytics/analyticsQueryGateway';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import type { TChartWarningConfig } from '../constants/statusConfig';
import {
  annotationConfig,
  AnnotationKey,
  bannerConfig,
  BannerKey,
  chartWarningConfig,
  ChartWarningKey,
} from '../constants/statusConfig';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import { getUIMetrics } from '../utils/getUIMetric';
import { useUniverseAnalyticsRequestGate } from './useAnalyticsPermissions';

// Common Status Config
const useStatusConfiguration = (rawUniverseId?: number) => {
  const {
    client: { platformGatewayRAQIClient },
  } = useRAQIV2Client(false);

  const universeId = rawUniverseId && rawUniverseId > 0 ? rawUniverseId : undefined;
  // A universe's status config is only returned to users who can view its analytics, so skip
  // it when the permission lookup denies access. If the lookup fails, still request it so a
  // permission-service outage doesn't hide data-issue banners, warnings and annotations.
  // Charts and banners mount after the page's permission check settles, so retrying a
  // failed check here would put the page back into loading and remount them.
  const { canRequest: canRequestUniverseAnalytics } = useUniverseAnalyticsRequestGate(
    universeId ?? uninitializedUniverseId,
    { retryOnMount: false },
  );
  return useQuery({
    queryKey: ['status-configuration', universeId],
    queryFn: async () => platformGatewayRAQIClient.getStatusConfig({ universeId }),
    enabled: universeId === undefined || canRequestUniverseAnalytics,
    initialData: {
      bannerConfigurations: [],
      annotationConfigurations: [],
      chartWarningConfigurations: [],
    },
    initialDataUpdatedAt: 0,
    staleTime: 180_000, // 3 minutes
    throwOnError: (error) => {
      // Authentication or analytics access failures (401/403) leave viewers without status configs.
      const status = getResponseFromError(error)?.status;
      if (status !== 401 && status !== 403) {
        logAnalyticsError(`${error}`);
      }
      return false;
    },
  });
};

/**
 * Matches a status-config target against the current surface's targets while
 * preserving concrete API-variant specificity when both sides carry concrete
 * API metrics (e.g. Explore Mode querying `ClientFpsP50` must not match a
 * banner scoped to `ClientFpsP90`).
 *
 * When a surface passes a UI metric identity (predefined pages, chart warnings)
 * and the config carries an API metric name, match via `getUIMetrics` so shared
 * backing variants (such as `MemoryUsage*` -> both `ServerMemoryUsageV2` and
 * `ServerMemoryUsageByServerAge`) match every owning UI metric.
 */
const isStatusConfigTargetMatching = (
  configTarget: string,
  currentTargetSet: ReadonlySet<string>,
  currentUiMetricTargets: ReadonlySet<string>,
  currentApiOwnedUiTargets: ReadonlySet<string>,
): boolean => {
  if (currentTargetSet.has(configTarget)) {
    return true;
  }
  if (isValidEnumValue(RAQIV2APIMetric, configTarget)) {
    return getUIMetrics(configTarget).some((uiMetric) => currentUiMetricTargets.has(uiMetric));
  }
  if (isValidEnumValue(RAQIV2UIMetric, configTarget)) {
    return currentApiOwnedUiTargets.has(configTarget);
  }
  return false;
};

const getRelevantConfigurations = <
  T extends BannerConfiguration | AnnotationConfiguration | ChartWarningConfiguration,
>(
  currentTargets: string[],
  configs: T[],
): T[] => {
  const relevantConfigs: T[] = [];
  const currentTargetSet = new Set(currentTargets);
  const currentUiMetricTargets = new Set<string>();
  const currentApiOwnedUiTargets = new Set<string>();
  currentTargets.forEach((target) => {
    if (isValidEnumValue(RAQIV2UIMetric, target)) {
      currentUiMetricTargets.add(target);
    } else if (isValidEnumValue(RAQIV2APIMetric, target)) {
      getUIMetrics(target).forEach((uiMetric) => currentApiOwnedUiTargets.add(uiMetric));
    }
  });

  configs?.forEach((config) => {
    const { targets, key } = config;
    if (
      key &&
      !!targets?.some((target) =>
        isStatusConfigTargetMatching(
          target,
          currentTargetSet,
          currentUiMetricTargets,
          currentApiOwnedUiTargets,
        ),
      )
    ) {
      relevantConfigs.push({ ...config, key });
    }
  });
  return relevantConfigs;
};

// Banner Configuration
const isValidBannerKey = (key: string | undefined): key is BannerKey => {
  return key !== undefined && isValidEnumValue(BannerKey, key);
};

const isValidBannerCategory = (category: string | undefined): category is BannerCategory => {
  return category !== undefined && isValidEnumValue(BannerCategory, category);
};

const isValidBannerConfigItem = (item: {
  key?: string;
  category?: string;
}): item is { key: BannerKey; category: BannerCategory } => {
  return isValidBannerKey(item.key) && isValidBannerCategory(item.category);
};

const useBannerConfiguration = (
  pageIncludedTargets: string[],
  universeId?: number,
): BannerConfiguration[] => {
  const {
    data: { bannerConfigurations },
  } = useStatusConfiguration(universeId);

  return getRelevantConfigurations(pageIncludedTargets, bannerConfigurations ?? []);
};

export const useAnalyticsBannerConfiguration = (
  pageVisibleMetrics: string[],
  universeId?: number,
  requiredCategory?: BannerCategory,
) => {
  const data = useBannerConfiguration(pageVisibleMetrics, universeId);

  return useMemo(
    () => ({
      data: data
        .filter(
          ({ category: responseCategory }) =>
            !requiredCategory || responseCategory === requiredCategory,
        )
        .filter(isValidBannerConfigItem)
        .map(({ key, category: responseCategory }) => ({
          key,
          responseCategory,
          ...bannerConfig[key],
        })),
    }),
    [data, requiredCategory],
  );
};

// Annotation Configuration
const isValidAnnotationKey = (key: string | undefined): key is AnnotationKey => {
  return key !== undefined && isValidEnumValue(AnnotationKey, key);
};

const toAnnotationUiMetricTargets = (target: string): TRAQIV2UIMetric[] => {
  if (isValidEnumValue(RAQIV2Metric, target) || isValidEnumValue(RAQIV2UIMetric, target)) {
    return [target];
  }
  if (isValidEnumValue(RAQIV2APIMetric, target)) {
    return getUIMetrics(target);
  }
  return [];
};

const isValidAnnotationDimensionTarget = (target: string): target is TRAQIV2Dimension => {
  return (
    isValidEnumValue(RAQIV2Dimension, target) || isValidEnumValue(RAQIV2UIPseudoDimension, target)
  );
};

/**
 * Validates and parses an annotation time string.
 * Supports both Unix timestamps (numeric strings) and ISO date strings.
 */
const parseAnnotationTime = (time: string | undefined): Date | null => {
  if (time === undefined) {
    return null;
  }

  // Try parsing as a Unix timestamp (numeric string)
  const numericValue = Number(time);
  if (!Number.isNaN(numericValue)) {
    return new Date(numericValue);
  }

  // Try parsing as an ISO date string
  const parsedDate = new Date(time);
  if (!Number.isNaN(parsedDate.getTime())) {
    return parsedDate;
  }

  return null;
};

type AnnotationConfigurationResult = {
  announcementAnnotations: TimeSeriesAnnotation[];
  isAnnotationTargetingMetric: (annotationId: TAnnotationId, metric: TRAQIV2UIMetric) => boolean;
  /**
   * Whether the annotation applies to a chart showing the given dimensions.
   * True when the annotation targets one of them, or when it declares no
   * dimension targets at all and is therefore dimension-agnostic.
   */
  isAnnotationRelevantToDimensions: (
    annotationId: TAnnotationId,
    dimensions: readonly TRAQIV2Dimension[],
  ) => boolean;
};

// Status-config is fetched once per page but `useAnnotationConfiguration` is
// mounted per chart. Module-scope dedupe keeps an unrecognized-dimension
// warning to a single Sentry/console event per session instead of once per
// chart and again on every refetch.
const loggedUnrecognizedDimensionWarnings = new Set<string>();

const logUnrecognizedDimensionWarningOnce = (warning: string): void => {
  if (loggedUnrecognizedDimensionWarnings.has(warning)) {
    return;
  }
  loggedUnrecognizedDimensionWarnings.add(warning);
  logAnalyticsError(warning);
};

export const resetLoggedUnrecognizedDimensionWarnings = (): void => {
  loggedUnrecognizedDimensionWarnings.clear();
};

export const useAnnotationConfiguration = (universeId?: number): AnnotationConfigurationResult => {
  const {
    data: { annotationConfigurations },
  } = useStatusConfiguration(universeId);

  const { announcementAnnotations, annotationTargetsMap, unrecognizedDimensionWarnings } =
    useMemo(() => {
      const annotations: TimeSeriesAnnotation[] = [];
      const targetsMap = new Map<
        TAnnotationId,
        {
          metricTargets: Set<TRAQIV2UIMetric>;
          dimensionTargets: Set<TRAQIV2Dimension>;
          isDimensionAgnostic: boolean;
        }
      >();
      const warnings: string[] = [];

      annotationConfigurations?.forEach((config) => {
        const { key, targets, unixStartTime, unixEndTime, dimensions: dimensionTargets } = config;

        if (!isValidAnnotationKey(key)) {
          return;
        }

        const parsedStartTime = parseAnnotationTime(unixStartTime);
        if (parsedStartTime === null) {
          return;
        }
        const parsedEndTime = parseAnnotationTime(unixEndTime);
        const validEndTime =
          parsedEndTime && parsedEndTime.getTime() > parsedStartTime.getTime()
            ? parsedEndTime
            : undefined;

        // Keep the original target names for annotationId so distinct configs
        // targeting different API variants of the same UI metric do not collide.
        const validRawMetricTargets: string[] = [];
        const normalizedMetricTargets = new Set<TRAQIV2UIMetric>();
        targets?.forEach((target) => {
          const uiMetrics = toAnnotationUiMetricTargets(target);
          if (uiMetrics.length > 0) {
            validRawMetricTargets.push(target);
            uiMetrics.forEach((uiMetric) => normalizedMetricTargets.add(uiMetric));
          }
        });
        const validDimensionTargets =
          dimensionTargets?.filter(isValidAnnotationDimensionTarget) ?? [];
        const unrecognizedDimensionTargets =
          dimensionTargets?.filter((dimension) => !isValidAnnotationDimensionTarget(dimension)) ??
          [];
        if (unrecognizedDimensionTargets.length > 0) {
          warnings.push(
            `Annotation config ${key} declared unrecognized dimensions: ${unrecognizedDimensionTargets.join(',')}`,
          );
        }
        const validTargets = [...validRawMetricTargets, ...validDimensionTargets];
        if (validTargets.length === 0) {
          return;
        }

        const annotationId = toAnnotationId(
          `${key}-${validTargets.join('-')}-${unixStartTime}-${unixEndTime ?? ''}`,
        );

        annotations.push({
          id: annotationId,
          type: AnnotationType.Announcement,
          translationKey: annotationConfig[key].translationKey,
          links: annotationConfig[key].links,
          startUtc: parsedStartTime,
          ...(validEndTime ? { endUtc: validEndTime } : {}),
        });

        targetsMap.set(annotationId, {
          metricTargets: normalizedMetricTargets,
          dimensionTargets: new Set(validDimensionTargets),
          isDimensionAgnostic: !dimensionTargets || dimensionTargets.length === 0,
        });
      });

      return {
        announcementAnnotations: annotations,
        annotationTargetsMap: targetsMap,
        unrecognizedDimensionWarnings: warnings,
      };
    }, [annotationConfigurations]);

  useEffect(() => {
    unrecognizedDimensionWarnings.forEach(logUnrecognizedDimensionWarningOnce);
  }, [unrecognizedDimensionWarnings]);

  const isAnnotationTargetingMetric = useCallback(
    (annotationId: TAnnotationId, metric: TRAQIV2UIMetric): boolean => {
      const targets = annotationTargetsMap.get(annotationId)?.metricTargets;
      return targets?.has(metric) ?? false;
    },
    [annotationTargetsMap],
  );

  const isAnnotationRelevantToDimensions = useCallback(
    (annotationId: TAnnotationId, dimensions: readonly TRAQIV2Dimension[]): boolean => {
      const targetConfig = annotationTargetsMap.get(annotationId);
      if (!targetConfig) {
        return false;
      }
      if (targetConfig.isDimensionAgnostic) {
        return true;
      }
      return dimensions.some((dimension) => targetConfig.dimensionTargets.has(dimension));
    },
    [annotationTargetsMap],
  );

  return useMemo(
    () => ({
      announcementAnnotations,
      isAnnotationTargetingMetric,
      isAnnotationRelevantToDimensions,
    }),
    [announcementAnnotations, isAnnotationTargetingMetric, isAnnotationRelevantToDimensions],
  );
};

// Chart warning Configuration
export const useChartWarningConfiguration = (
  metrics: TRAQIV2UIMetric[],
  universeId?: number,
): TChartWarningConfig[] => {
  const {
    data: { chartWarningConfigurations },
  } = useStatusConfiguration(universeId);

  return useMemo(() => {
    const configs = getRelevantConfigurations(metrics, chartWarningConfigurations ?? []);
    return configs
      .filter(
        (config): config is { key: ChartWarningKey } =>
          !!config.key && isValidEnumValue(ChartWarningKey, config.key),
      )
      .map((config) => chartWarningConfig[config.key]);
  }, [metrics, chartWarningConfigurations]);
};
