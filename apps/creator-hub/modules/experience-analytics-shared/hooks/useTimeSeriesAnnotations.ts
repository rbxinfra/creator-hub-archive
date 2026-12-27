'use memo';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
} from '@rbx/creator-analytics/configured';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import {
  toAnnotationId,
  type TimeSeriesAnnotation,
} from '@modules/charts-generic/charts/types/Annotations';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import { useAnnotationsClient } from '@modules/charts-generic/context/AnnotationsClientProvider';
import useLocale from '@modules/charts-generic/context/useLocale';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type {
  AnnotationAlertType,
  RAQIV2ChartResource,
  RAQIV2QueryFilter,
} from '@modules/clients/analytics';
import { AnnotationType, isAnnotationAlertType } from '@modules/clients/analytics';
import { AdsActivityEventType } from '@modules/clients/analytics/annotations/adsActivityAnnotations';
import useAnalyticsAlertReadPermissions from '@modules/experience-alerts/hooks/useAnalyticsAlertReadPermissions';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { getRecordEntries } from '@modules/miscellaneous/utils/helperUtils';
import { adaptConfiguredAlertIncidentsToRangeAnnotations } from '../adapters/configuredAlertIncidentAdapter';
import { adaptAlertAnnotationSeriesToRange } from '../adapters/customAnnotationAdapter';
import { useCampaignPreviewSubscriptions } from '../components/TimeSeriesAnnotationLabels/useRecordedCampaignAdsQuery';
import type {
  SourceMetricConfig,
  SourceMetricConfigWithSeverityDimension,
  SourceMetricConfigWithChartSpec,
} from '../constants/annotationConfig';
import {
  AnnotationConfig,
  MetricAnnotationType,
  isAnnotationTypeNotSelectable,
} from '../constants/annotationConfig';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type RAQIV2ChartContext from '../types/RAQIV2ChartContext';
import computeRAQIV2SpecOverride from '../utils/computeRAQIV2SpecOverride';
import getMetricTooltipWithLinkRenderer from '../utils/getMetricTooltipWithLinkRenderer';
import { hydrateAdsActivityDetails } from '../utils/hydrateAdsActivityDetails';
import type { RAQIV2CombinedAPIClientWrapper } from '../utils/makeRAQIV2Request';
import makeRAQIV2Request from '../utils/makeRAQIV2Request';
import {
  getLatestMappedAnalyticsQueryErrors,
  mappedAnalyticsQueryResultToGenericChartState,
} from './analyticsQueryResultAdapters';
import type {
  AnalyticsQueryExecutionContext,
  AnalyticsQueryRetryState,
} from './analyticsQueryTypes';
import { createAnalyticsDomainClient } from './makeAnalyticsDomainRequest';
import settleMappedAnalyticsRequests from './settleMappedAnalyticsRequests';
import singleToMappedRequest from './singleToMappedRequest';
import useAnalyticsDomainRequestPath from './useAnalyticsDomainRequestPath';
import { useUniverseAnalyticsRequestGate } from './useAnalyticsPermissions';
import useMappedAnalyticsQuery, {
  type MappedAnalyticsQueryResult,
} from './useMappedAnalyticsQuery';
import useMappedApiRequest from './useMappedApiRequest';
import { useRAQIV2ExecutionScope } from './useRAQIV2ExecutionScope';
import { useAnnotationConfiguration } from './useStatusConfiguration';

const TimeSeriesAnnotationsQueryKeyRoot = ['analytics', 'time-series-annotations', 1] as const;
// Annotation and configured-incident clients already use a one-minute freshness cadence.
const TimeSeriesAnnotationsStaleTime = 60 * 1000;

const useAnnotationGroupState = (
  query: MappedAnalyticsQueryResult<AnnotationType, TimeSeriesAnnotation[]>,
  enabled: boolean,
) => {
  const state = mappedAnalyticsQueryResultToGenericChartState(query);
  // Retrying a group without cached data clears its error and returns it to pending.
  // Only an initial load should hide the other group's annotations.
  const [failedIdentity, setFailedIdentity] = useState<typeof query.queryIdentity | null>(null);
  const retrying = enabled && state.isDataLoading && failedIdentity === query.queryIdentity;
  const showRetry =
    enabled && (retrying || getLatestMappedAnalyticsQueryErrors(query).hasNonForbiddenFailure);
  const nextIdentity = showRetry ? query.queryIdentity : null;
  if (failedIdentity !== nextIdentity) {
    setFailedIdentity(nextIdentity);
  }
  return {
    ...state,
    isDataLoading: state.isDataLoading && !retrying,
    showRetry,
    isRefreshing: query.isRefreshing || retrying,
  };
};

type RequestContextByUniqueKey = Map<
  string,
  {
    supportedMetrics: TRAQIV2UIMetric[];
    sourceMetricConfig: SourceMetricConfigWithSeverityDimension;
  }
>;

type ChartContextAnnotationsOverride = {
  annotationRequestKey: string;
  replacedAnnotationTypes: AnnotationAlertType[];
  annotations: TimeSeriesAnnotation[];
};

function getSourceMetricContextsForAnnotationType(
  annotationType: AnnotationType,
  metricAnnotationType: MetricAnnotationType.AlertMetricWithSeverityDimension,
): SourceMetricConfigWithSeverityDimension[];

function getSourceMetricContextsForAnnotationType(
  annotationType: AnnotationType,
  metricAnnotationType: MetricAnnotationType.AlertMetricWithChartContext,
): SourceMetricConfigWithChartSpec[];

function getSourceMetricContextsForAnnotationType(
  annotationType: AnnotationType,
  metricAnnotationType:
    | MetricAnnotationType.AlertMetricWithSeverityDimension
    | MetricAnnotationType.AlertMetricWithChartContext,
): (SourceMetricConfigWithSeverityDimension | SourceMetricConfigWithChartSpec)[] {
  const { perMetricConfigs } = AnnotationConfig[annotationType];
  const contexts: SourceMetricConfig[] = [];

  getRecordEntries(perMetricConfigs).forEach(([, perMetricConfig]) => {
    if (
      perMetricConfig.type === metricAnnotationType &&
      'sourceMetricContextInPriorityOrder' in perMetricConfig
    ) {
      const { sourceMetricContextInPriorityOrder } = perMetricConfig;
      sourceMetricContextInPriorityOrder.forEach((context, priority) => {
        contexts.push({ ...context, priority });
      });
    }
  });

  return contexts;
}

function buildRequestsContextByUniqueKey(
  annotationType: AnnotationAlertType,
): RequestContextByUniqueKey {
  const contexts = getSourceMetricContextsForAnnotationType(
    annotationType,
    MetricAnnotationType.AlertMetricWithSeverityDimension,
  );

  return contexts.reduce((acc, context) => {
    const { metric: sourceMetric, granularity, breakdown, descriptionLink, priority } = context;
    const key = `${sourceMetric}-${granularity}-${breakdown}-${descriptionLink}`;
    const value = acc.get(key);
    if (value) {
      value.supportedMetrics.push(sourceMetric);
    } else {
      acc.set(key, {
        supportedMetrics: [sourceMetric],
        sourceMetricConfig: {
          metric: sourceMetric,
          granularity,
          breakdown,
          descriptionLink,
          priority,
        },
      });
    }
    return acc;
  }, new Map<string, { supportedMetrics: TRAQIV2UIMetric[]; sourceMetricConfig: SourceMetricConfigWithSeverityDimension }>());
}

async function fetchInitialAnnotationAlerts(
  annotationType: AnnotationAlertType,
  resource: RAQIV2ChartResource,
  startUtc: Date,
  endUtc: Date,
  raqiClient: RAQIV2CombinedAPIClientWrapper,
): Promise<TimeSeriesAnnotation[]> {
  const requestsContextByUniqueKey = buildRequestsContextByUniqueKey(annotationType);

  const requests = Array.from(requestsContextByUniqueKey.values()).map(
    async ({
      sourceMetricConfig: { metric, granularity, breakdown, descriptionLink, priority },
    }) => {
      const response = await makeRAQIV2Request(
        {
          resource,
          metric,
          breakdown: [breakdown],
          timeSpec: { rangeType: RAQIV2DateRangeType.Custom, startTime: startUtc, endTime: endUtc },
          granularity,
        },
        raqiClient,
      );
      return adaptAlertAnnotationSeriesToRange({
        annotationType,
        response,
        priority,
        descriptionLink,
        fallbackTooltipRenderer: getMetricTooltipWithLinkRenderer(metric, descriptionLink),
      });
    },
  );

  const responses = await Promise.all(requests);
  return responses.flat();
}

async function fetchAlertAnnotationsForChartContext(
  annotationType: AnnotationAlertType,
  context: RAQIV2ChartContext,
  raqiClient: RAQIV2CombinedAPIClientWrapper,
): Promise<TimeSeriesAnnotation[]> {
  const contexts = getSourceMetricContextsForAnnotationType(
    annotationType,
    MetricAnnotationType.AlertMetricWithChartContext,
  );

  const requests = contexts.map(async (sourceContext) => {
    const { metric, descriptionLink, priority, ...specOverride } = sourceContext;
    const requestSpec = computeRAQIV2SpecOverride(
      {
        breakdown: context.breakdown,
        filter: context.filter,
        granularity: context.granularity,
        timeSpec: context.timeSpec,
        limit: context.limit,
      },
      specOverride,
    );

    const response = await makeRAQIV2Request(
      {
        resource: context.resource,
        metric,
        breakdown: requestSpec.breakdown,
        filter: requestSpec.filter,
        timeSpec: requestSpec.timeSpec ?? context.timeSpec,
        granularity: requestSpec.granularity ?? context.granularity,
        limit: requestSpec.limit,
      },
      raqiClient,
    );

    return adaptAlertAnnotationSeriesToRange({
      annotationType,
      response,
      priority,
      descriptionLink,
      fallbackTooltipRenderer: getMetricTooltipWithLinkRenderer(metric, descriptionLink),
    });
  });

  const annotationArrays = await Promise.all(requests);
  return annotationArrays.flat();
}

const isValidAlertRAQIRequest = (
  breakdowns: readonly TRAQIV2Dimension[] | undefined,
  filters: readonly RAQIV2QueryFilter[] | undefined,
): boolean => {
  const hasPlaceVersionBreakdown =
    breakdowns?.some(
      (dim) =>
        dim === RAQIV2Dimension.PlaceVersion ||
        dim === RAQIV2UIPseudoDimension.LatestPlaceVersion ||
        dim === RAQIV2UIPseudoDimension.LatestPlaceVersionOnly,
    ) ?? false;
  const hasPlaceVersionFilter =
    filters?.some((filter) => filter.dimension === RAQIV2Dimension.PlaceVersion) ?? false;
  const hasPlaceFilter =
    filters?.some((filter) => filter.dimension === RAQIV2Dimension.Place) ?? false;
  const hasPlaceVersion = hasPlaceVersionBreakdown || hasPlaceVersionFilter;
  return !hasPlaceVersion || hasPlaceFilter;
};

const hasRequiredBreakdown = (
  contextBreakdowns: readonly TRAQIV2Dimension[] | undefined,
  requiredBreakdowns: readonly TRAQIV2Dimension[] | undefined,
): boolean => {
  if (!requiredBreakdowns || requiredBreakdowns.length === 0) {
    return true;
  }
  if (!contextBreakdowns || contextBreakdowns.length === 0) {
    return false;
  }
  return requiredBreakdowns.some((required) => contextBreakdowns.includes(required));
};

/**
 * Handles fetching and formatting of annotation data.
 */
export const useTimeSeriesAnnotations = ({
  resource,
  placeId,
  rootPlaceId,
  funnelName,
  annotationTypes: givenAnnotationTypes,
  startUtc,
  endUtc,
  adsScope,
}: {
  resource: RAQIV2ChartResource;
  placeId?: number;
  rootPlaceId?: number;
  funnelName?: string;
  annotationTypes: AnnotationType[];
  startUtc: Date;
  endUtc: Date;
  adsScope?: string;
}): {
  timeSeriesAnnotations: TimeSeriesAnnotation[] | null;
  getCurrentSupportedAnnotations: (
    metrics: NonEmptyArray<TRAQIV2UIMetric>,
    isSupportedOverride?: (annotationType: AnnotationType) => boolean | undefined,
    targetingDimensions?: readonly TRAQIV2Dimension[],
  ) => TimeSeriesAnnotation[] | undefined;
  updateTimeSeriesAnnotationsGivenChartContext: (context: RAQIV2ChartContext) => Promise<void>;
  annotationRetry?: AnalyticsQueryRetryState;
} & GenericChartState => {
  const { translate, ready: isTranslationReady } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const path = useAnalyticsDomainRequestPath();
  const scope = useRAQIV2ExecutionScope(path === 'query');
  const { client: raqiClient } = useRAQIV2Client(false);
  const { client: uncachedRaqiClient } = useRAQIV2Client(true);
  const { annotationsClient } = useAnnotationsClient(resource.type);
  const { isEligible } = useAnalyticsRequestEligibility();
  const queryClient = useQueryClient();
  const [chartContextOverride, setChartContextOverride] =
    useState<ChartContextAnnotationsOverride | null>(null);
  const lastChartContextOwnerRef = useRef('');
  const latestChartContextOwnerRef = useRef('');
  const chartContextRequestGenerationRef = useRef(0);
  // status-config endpoint is universe-scoped; only forward the id when the resource is a Universe.
  // For Group/User resources, passing the id would be treated as a universeId and 403.
  const statusConfigUniverseId =
    resource.type === ChartResourceType.Universe ? resource.id : undefined;
  const { announcementAnnotations, isAnnotationTargetingMetric, isAnnotationRelevantToDimensions } =
    useAnnotationConfiguration(statusConfigUniverseId);

  const annotationTypes = useMemo(() => {
    // Collect all annotation types from AnnotationType that are classified as NotSelectableCategory
    const notSelectableAnnotationTypes = Object.values(AnnotationType).filter((annotationType) => {
      return isAnnotationTypeNotSelectable(annotationType);
    });
    return Array.from(new Set([...givenAnnotationTypes, ...notSelectableAnnotationTypes]));
  }, [givenAnnotationTypes]);
  // Configured-alert incidents are universe-scoped. The alert control plane needs a universe
  // enrolled in performance monitoring and view-analytics permission. Wait for those so we skip
  // the request instead of getting a 403.
  const needsIncidentPermission =
    resource.type === ChartResourceType.Universe &&
    annotationTypes.includes(AnnotationType.ConfiguredAlertIncident);
  const { canListIncidents, isPending: isIncidentPermissionPending } =
    useAnalyticsAlertReadPermissions(needsIncidentPermission ? resource.id : undefined);
  // The annotations API returns 400 for an invalid universe id and 403 to users who can't view
  // the universe's analytics. The gate never settles for an invalid id, so don't wait on it.
  const isUniverseResource = resource.type === ChartResourceType.Universe;
  const universeAnnotationsGate = useUniverseAnalyticsRequestGate(
    isUniverseResource ? resource.id : uninitializedUniverseId,
    { retryOnMount: false },
  );
  // Keep the last settled decision while a failed lookup is retried, so shown annotations stay.
  const isGateSettled = universeAnnotationsGate.canRequest || universeAnnotationsGate.isDenied;
  const [settledGate, setSettledGate] = useState<{
    universeId: number;
    canRequest: boolean;
  } | null>(null);
  if (
    isGateSettled &&
    (settledGate?.universeId !== resource.id ||
      settledGate.canRequest !== universeAnnotationsGate.canRequest)
  ) {
    setSettledGate({ universeId: resource.id, canRequest: universeAnnotationsGate.canRequest });
  }
  const annotationsGate = isGateSettled
    ? universeAnnotationsGate
    : settledGate?.universeId === resource.id
      ? settledGate
      : null;
  const canRequestAnnotations = !isUniverseResource || annotationsGate?.canRequest === true;
  const isAnnotationPermissionPending =
    isUniverseResource && resource.id > 0 && annotationsGate === null;
  const annotationRequestKey = useMemo(
    () =>
      JSON.stringify({
        scope,
        resource: { id: resource.id, type: resource.type },
        placeId,
        rootPlaceId,
        funnelName,
        annotationTypes: [...annotationTypes].sort(),
        startUtc: startUtc.toISOString(),
        endUtc: endUtc.toISOString(),
        adsScope,
      }),
    [
      adsScope,
      annotationTypes,
      endUtc,
      funnelName,
      placeId,
      resource,
      rootPlaceId,
      startUtc,
      scope,
    ],
  );
  const annotationInput = useMemo(
    () => ({
      resource,
      startUtc,
      endUtc,
      placeId,
      rootPlaceId,
      funnelName,
      adsScope,
      locale,
      isTranslationReady,
      needsIncidentPermission,
      canListIncidents,
      canRequestAnnotations,
    }),
    [
      resource,
      startUtc,
      endUtc,
      placeId,
      rootPlaceId,
      funnelName,
      adsScope,
      locale,
      isTranslationReady,
      needsIncidentPermission,
      canListIncidents,
      canRequestAnnotations,
    ],
  );
  const fetchAnnotation = useCallback(
    async (
      input: typeof annotationInput,
      annotationType: AnnotationType,
      signal: AbortSignal,
      context?: AnalyticsQueryExecutionContext,
    ): Promise<TimeSeriesAnnotation[] | null> => {
      // Remaining `AnnotationType` values use the default branch (`getAnnotations` + hydrate).
      // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check -- default handles all non-alert/non-announcement types
      switch (annotationType) {
        case AnnotationType.RetentionCorhortDisclaimer:
          return [
            {
              id: toAnnotationId(
                `${annotationType}-${input.startUtc.getTime()}-${input.endUtc.getTime()}`,
              ),
              type: annotationType,
              startUtc: input.startUtc,
              endUtc: input.endUtc,
            },
          ];
        case AnnotationType.ClientCrashRateNotStableAlert:
        case AnnotationType.MemoryStoreRequestsAlert:
        case AnnotationType.MemoryStoreMemoryUsageAlert:
          return fetchInitialAnnotationAlerts(
            annotationType,
            input.resource,
            input.startUtc,
            input.endUtc,
            context ? createAnalyticsDomainClient(uncachedRaqiClient, context) : raqiClient,
          );
        case AnnotationType.Announcement:
          return null; // Local announcements are merged after the requests settle.
        case AnnotationType.ConfiguredAlertIncident: {
          if (input.needsIncidentPermission && !input.canListIncidents) {
            return [];
          }
          const items = await annotationsClient.getCustomAlertAnnotation(
            {
              resource: input.resource,
              startUtc: input.startUtc,
              endUtc: input.endUtc,
            },
            signal,
          );
          return adaptConfiguredAlertIncidentsToRangeAnnotations(items);
        }
        default: {
          if (!input.canRequestAnnotations) {
            return [];
          }
          const request = {
            annotationType,
            resource: input.resource,
            placeId: input.placeId,
            rootPlaceId: input.rootPlaceId,
            funnelName: input.funnelName,
            startUtc: input.startUtc,
            endUtc: input.endUtc,
          };
          const annotations = context
            ? await annotationsClient.getScopedAnnotations(request, context)
            : await annotationsClient.getAnnotations(request);
          const hydrated = await annotationsClient.hydrateAnnotations(
            annotations,
            annotationType,
            translate,
          );
          if (
            annotationType === AnnotationType.AdsActivity &&
            input.resource.type === ChartResourceType.Universe &&
            input.adsScope
          ) {
            await hydrateAdsActivityDetails(
              queryClient,
              hydrated,
              input.adsScope,
              input.resource.id,
              signal,
            );
          }
          return hydrated;
        }
      }
    },
    [uncachedRaqiClient, raqiClient, annotationsClient, queryClient, translate],
  );
  const executeAnnotations = useCallback(
    (
      input: typeof annotationInput,
      types: readonly AnnotationType[],
      context: AnalyticsQueryExecutionContext,
    ) =>
      settleMappedAnalyticsRequests(
        types,
        (type) => fetchAnnotation(input, type, context.signal, context),
        context,
      ),
    [fetchAnnotation],
  );
  const activeLegacyRequests = useRef(new Set<AbortController>());
  const fetchLegacyAnnotations = useCallback(
    (types: AnnotationType[]) =>
      singleToMappedRequest(async (type: AnnotationType) => {
        const controller = new AbortController();
        activeLegacyRequests.current.add(controller);
        try {
          return await fetchAnnotation(annotationInput, type, controller.signal);
        } finally {
          activeLegacyRequests.current.delete(controller);
        }
      })(types),
    [annotationInput, fetchAnnotation],
  );
  useEffect(() => {
    const active = activeLegacyRequests.current;
    return () => {
      active.forEach((controller) => controller.abort());
      active.clear();
    };
  }, [fetchLegacyAnnotations, path]);
  const annotationDefinition = useMemo(
    () => ({
      keyRoot: TimeSeriesAnnotationsQueryKeyRoot,
      staleTime: TimeSeriesAnnotationsStaleTime,
      execute: executeAnnotations,
    }),
    [executeAnnotations],
  );
  // Ads hydration has its own stable ID set so changing another annotation type
  // does not cancel its in-flight campaign requests.
  const otherAnnotationTypes = useMemo(
    () =>
      annotationTypes.filter(
        (type) => type !== AnnotationType.AdsActivity && type !== AnnotationType.Announcement,
      ),
    [annotationTypes],
  );
  const hasAdsActivity = annotationTypes.includes(AnnotationType.AdsActivity);
  const adsAnnotationTypes = useMemo(
    () => (hasAdsActivity ? [AnnotationType.AdsActivity] : []),
    [hasAdsActivity],
  );
  const permissionsReady = !needsIncidentPermission || !isIncidentPermissionPending;
  const legacy = useMappedApiRequest(
    annotationTypes,
    fetchLegacyAnnotations,
    path === 'legacy' && isEligible && !isAnnotationPermissionPending && permissionsReady,
  );
  const requestsEnabled =
    path === 'query' &&
    isEligible &&
    isTranslationReady &&
    !resource.isLoading &&
    !isAnnotationPermissionPending;
  const annotationsQuery = useMappedAnalyticsQuery({
    definition: annotationDefinition,
    input: annotationInput,
    ids: otherAnnotationTypes,
    enabled: requestsEnabled && permissionsReady,
  });
  const adsAnnotationInput = useMemo(
    () => ({ ...annotationInput, needsIncidentPermission: false, canListIncidents: false }),
    [annotationInput],
  );
  const adsQuery = useMappedAnalyticsQuery({
    definition: annotationDefinition,
    input: adsAnnotationInput,
    ids: adsAnnotationTypes,
    enabled: requestsEnabled,
  });
  const otherState = useAnnotationGroupState(annotationsQuery, requestsEnabled && permissionsReady);
  const adsState = useAnnotationGroupState(adsQuery, requestsEnabled);
  const hasOtherAnnotations = otherAnnotationTypes.length > 0;
  const isDataLoading =
    path !== 'query'
      ? legacy.isDataLoading
      : (hasOtherAnnotations && otherState.isDataLoading) ||
        (hasAdsActivity && adsState.isDataLoading);
  const isResponseFailed =
    path !== 'query'
      ? legacy.isResponseFailed
      : (hasOtherAnnotations && otherState.isResponseFailed) ||
        (hasAdsActivity && adsState.isResponseFailed);
  const isUserForbidden =
    path !== 'query'
      ? legacy.isUserForbidden
      : isResponseFailed &&
        (!hasOtherAnnotations || otherState.isUserForbidden) &&
        (!hasAdsActivity || adsState.isUserForbidden);
  const { showRetry: retryOther } = otherState;
  const { showRetry: retryAds } = adsState;
  const { refresh: refreshOtherAnnotations, data: otherAnnotationData } = annotationsQuery;
  const { refresh: refreshAdsAnnotations, data: adsAnnotationData } = adsQuery;
  const refreshAnnotations = useCallback(async () => {
    await Promise.all([
      ...(retryOther ? [refreshOtherAnnotations()] : []),
      ...(retryAds ? [refreshAdsAnnotations()] : []),
    ]);
  }, [retryOther, retryAds, refreshOtherAnnotations, refreshAdsAnnotations]);
  const isRefreshingAnnotations = otherState.isRefreshing || adsState.isRefreshing;
  // Announcements come from local status config. Updating them must not restart network work.
  const initialTimeSeriesAnnotations = useMemo(
    () =>
      isDataLoading
        ? null
        : annotationTypes.flatMap((type) => {
            if (type === AnnotationType.Announcement) {
              return announcementAnnotations;
            }
            const results =
              path !== 'query'
                ? legacy.data
                : type === AnnotationType.AdsActivity
                  ? adsAnnotationData
                  : otherAnnotationData;
            return results.get(type) ?? [];
          }),
    [
      isDataLoading,
      path,
      legacy.data,
      annotationTypes,
      announcementAnnotations,
      adsAnnotationData,
      otherAnnotationData,
    ],
  );

  const timeSeriesAnnotations = useMemo(() => {
    if (
      initialTimeSeriesAnnotations === null ||
      chartContextOverride?.annotationRequestKey !== annotationRequestKey
    ) {
      return initialTimeSeriesAnnotations;
    }
    return [
      ...initialTimeSeriesAnnotations.filter(
        (annotation) =>
          !isAnnotationAlertType(annotation.type) ||
          !chartContextOverride.replacedAnnotationTypes.includes(annotation.type),
      ),
      ...chartContextOverride.annotations,
    ];
  }, [annotationRequestKey, chartContextOverride, initialTimeSeriesAnnotations]);

  const campaignPreviewIds = useMemo(() => {
    if (!adsScope) {
      return [];
    }
    const ids = new Set<string>();
    timeSeriesAnnotations?.forEach((annotation) => {
      if (
        annotation.type === AnnotationType.AdsActivity &&
        (annotation.eventType === AdsActivityEventType.CampaignStarted ||
          annotation.eventType === AdsActivityEventType.CampaignResumed)
      ) {
        ids.add(annotation.campaignId);
      }
    });
    return [...ids];
  }, [adsScope, timeSeriesAnnotations]);
  useCampaignPreviewSubscriptions(adsScope ?? '', campaignPreviewIds);

  const getCurrentSupportedAnnotations = useCallback(
    (
      metrics: NonEmptyArray<TRAQIV2UIMetric>,
      isSupportedOverride?: (annotationType: AnnotationType) => boolean | undefined,
      targetingDimensions?: readonly TRAQIV2Dimension[],
    ) => {
      return timeSeriesAnnotations?.filter((annotation) => {
        const overide = isSupportedOverride?.(annotation.type);
        if (overide !== undefined) {
          return overide;
        }

        if (annotation.type === AnnotationType.Announcement) {
          const matchesMetricTarget = metrics.some((metric) =>
            isAnnotationTargetingMetric(annotation.id, metric),
          );
          const matchesDimensionTarget = isAnnotationRelevantToDimensions(
            annotation.id,
            targetingDimensions ?? [],
          );
          return matchesMetricTarget && matchesDimensionTarget;
        }

        if (annotation.type === AnnotationType.ConfiguredAlertIncident) {
          // Metric match is enforced here; full chart-context filtering
          // (filter / breakdown overlap with the annotation's alert config)
          // is layered on top by `shouldShowConfiguredAlertIncident` inside
          // `useChartTimeSeriesAnnotations` once the per-chart breakdown /
          // filter are in scope.
          return metrics.some((metric) => metric === annotation.metric);
        }

        const { showForUnconfiguredMetrics, perMetricConfigs } = AnnotationConfig[annotation.type];

        if (!showForUnconfiguredMetrics && !metrics.some((metric) => perMetricConfigs[metric])) {
          // if showForUnconfiguredMetrics is false,
          // and no per-metric config is found
          return false;
        }

        return true;
      });
    },
    [timeSeriesAnnotations, isAnnotationTargetingMetric, isAnnotationRelevantToDimensions],
  );

  const updateTimeSeriesAnnotationsGivenChartContext = useCallback(
    async (context: RAQIV2ChartContext) => {
      const contextHash = JSON.stringify({
        resource: context.resource,
        breakdown: context.breakdown,
        filter: context.filter,
        granularity: context.granularity,
        timeSpec: context.timeSpec,
        limit: context.limit,
      });

      const contextOwner = `${annotationRequestKey}:${contextHash}`;
      if (
        lastChartContextOwnerRef.current === contextOwner ||
        latestChartContextOwnerRef.current === contextOwner
      ) {
        return;
      }
      if (!isValidAlertRAQIRequest(context.breakdown, context.filter)) {
        return;
      }

      const allChartContextAnnotationTypes = annotationTypes.filter(
        (annotationType): annotationType is AnnotationAlertType =>
          getSourceMetricContextsForAnnotationType(
            annotationType,
            MetricAnnotationType.AlertMetricWithChartContext,
          ).length > 0,
      );

      const chartContextAnnotationTypesToFetch = allChartContextAnnotationTypes.filter(
        (annotationType) => {
          const { perMetricConfigs } = AnnotationConfig[annotationType];
          const perMetricConfigEntries = getRecordEntries(perMetricConfigs);

          return perMetricConfigEntries.some(([, perMetricConfig]) => {
            if (perMetricConfig.type === MetricAnnotationType.AlertMetricWithChartContext) {
              return hasRequiredBreakdown(context.breakdown, perMetricConfig.requiredBreakdown);
            }
            return false;
          });
        },
      );

      if (allChartContextAnnotationTypes.length === 0) {
        return;
      }

      // Claim ownership only once a request will actually run.
      chartContextRequestGenerationRef.current += 1;
      const requestGeneration = chartContextRequestGenerationRef.current;
      latestChartContextOwnerRef.current = contextOwner;

      try {
        const updatedAnnotationsMap = await Promise.allSettled(
          chartContextAnnotationTypesToFetch.map(async (annotationType) => {
            const annotations = await fetchAlertAnnotationsForChartContext(
              annotationType,
              context,
              raqiClient,
            );
            return { annotationType, annotations };
          }),
        );

        if (
          chartContextRequestGenerationRef.current !== requestGeneration ||
          latestChartContextOwnerRef.current !== contextOwner
        ) {
          return;
        }
        const newAnnotations: TimeSeriesAnnotation[] = updatedAnnotationsMap
          .flatMap((item) => {
            if (item.status === 'rejected') {
              logAnalyticsError(`Fail to get annotation with chart context. ${item.reason}`);
              return null;
            }
            return item.value.annotations;
          })
          .filter((item) => item !== null);
        setChartContextOverride({
          annotationRequestKey,
          replacedAnnotationTypes: allChartContextAnnotationTypes,
          annotations: newAnnotations,
        });

        const everyFetchRejected =
          chartContextAnnotationTypesToFetch.length > 0 &&
          updatedAnnotationsMap.every((item) => item.status === 'rejected');
        if (everyFetchRejected) {
          if (latestChartContextOwnerRef.current === contextOwner) {
            latestChartContextOwnerRef.current = '';
          }
        } else {
          lastChartContextOwnerRef.current = contextOwner;
        }
      } catch (error) {
        if (chartContextRequestGenerationRef.current !== requestGeneration) {
          return;
        }
        if (latestChartContextOwnerRef.current === contextOwner) {
          latestChartContextOwnerRef.current = '';
        }
        const detail = error instanceof Error ? error.message : String(error);
        logAnalyticsError(`Fail to get annotation with chart context. ${detail}`);
      }
    },
    [annotationRequestKey, annotationTypes, raqiClient],
  );

  return useMemo(
    () => ({
      isDataLoading,
      isResponseFailed,
      isUserForbidden,
      timeSeriesAnnotations,
      getCurrentSupportedAnnotations,
      updateTimeSeriesAnnotationsGivenChartContext,
      annotationRetry:
        retryOther || retryAds
          ? { refresh: refreshAnnotations, isRefreshing: isRefreshingAnnotations }
          : undefined,
    }),
    [
      isDataLoading,
      isResponseFailed,
      isUserForbidden,
      timeSeriesAnnotations,
      getCurrentSupportedAnnotations,
      updateTimeSeriesAnnotationsGivenChartContext,
      retryOther,
      retryAds,
      refreshAnnotations,
      isRefreshingAnnotations,
    ],
  );
};

export default useTimeSeriesAnnotations;
