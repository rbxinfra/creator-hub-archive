import { useCallback, useEffect, useInsertionEffect, useMemo, useRef } from 'react';
import type { ChartDependencyStatus as AnalyticsUiChartDependencyStatus } from '@rbx/analytics-ui';
import { uuidService } from '@rbx/core';
import type { TRAQIV2Dimension, TRAQIV2UIMetric } from '@rbx/creator-analytics/configured';
import { useStableCallback } from '@rbx/react-utilities';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type { ChartResource } from '@modules/clients/analytics/analyticsRAQIShared';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { getPredefinedChartKey } from '../constants/RAQIV2PredefinedChartConfig';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import {
  type AnalyticsVisibilityState,
  useAnalyticsVisibility,
} from '../context/AnalyticsVisibilityContext';
import type { MetricLike } from '../types/ComputedMetric';
import {
  getTelemetryMetricNameFromMetricLike,
  getTelemetryMetricNameFromMetricLikes,
} from '../types/ComputedMetric';
import type { ChartConfig } from '../types/RAQIV2ChartConfig';
import getExpectedChartDataPoints from '../utils/getExpectedChartDataPoints';
import type { ChartLoadComparisonOptions } from '../utils/getExpectedChartDataPoints';
import logAnalyticsTelemetryEvent, {
  elapsedMilliseconds,
  getTelemetryErrorType,
  TelemetryRequestTriggers,
} from '../utils/logAnalyticsTelemetryEvent';
import type { RAQIV2RequestPath } from './useRAQIV2Request';

export type ChartLoadRequestStatus = {
  isDataLoading: boolean;
  isUserForbidden: boolean;
  isResponseFailed: boolean;
  hasNoData?: boolean;
  error?: Error | null;
  isClassificationReady?: boolean;
  isRequestInFlight?: boolean;
  clientCacheStatus?: ClientCacheStatus;
  requestPath?: RAQIV2RequestPath;
  getClientCacheStatus?: () => ClientCacheStatus | undefined;
  requestIdentity?: object | string;
  requestVersion?: number;
};

type ChartLoadOutcome =
  | 'success'
  | 'noData'
  | 'interruptedByUiChange'
  | 'unmountWhilePending'
  | 'forbidden'
  | 'responseFailed'
  | 'dependencyFailed'
  | 'dependencyTimeout';

export type ChartDependencyStatus =
  | AnalyticsUiChartDependencyStatus
  | { dependency: 'mapTopology'; status: 'pending' | 'ready' }
  | { dependency: 'mapTopology'; status: 'failed'; error: Error };

export type ChartLoadDependency =
  | 'translations'
  | ChartDependencyStatus['dependency']
  | 'chartRender';

/**
 * The order to report pending dependencies in, most blocking first. MapChart doesn't mount until
 * the topology loads, so a pending topology blocks the map even while the bar chart's Highcharts
 * modules are pending too.
 */
const PendingDependencyOrder = [
  'mapTopology',
  'highchartsModules',
] as const satisfies readonly ChartDependencyStatus['dependency'][];

export type ChartRenderStatus = Pick<
  ChartLoadRequestStatus,
  | 'clientCacheStatus'
  | 'requestPath'
  | 'getClientCacheStatus'
  | 'hasNoData'
  | 'isClassificationReady'
  | 'isDataLoading'
  | 'isResponseFailed'
  | 'isUserForbidden'
  | 'isRequestInFlight'
  | 'requestIdentity'
  | 'requestVersion'
>;

export type ChartLoadTelemetryBundle = {
  handleRAQIV2RequestResult: (status: ChartLoadRequestStatus) => void;
  completeChartRender: (status: ChartRenderStatus, target?: string) => void;
  handleChartDependencyStatus: (status: ChartDependencyStatus) => void;
};

type ChartTelemetryMetric = MetricLike<TRAQIV2UIMetric> | readonly MetricLike<TRAQIV2UIMetric>[];

const AnalyticsChartLoadEventType = 'analyticsChartLoad';
const ChartLoadSchemaVersion = 2;
const DefaultRenderTarget = 'chart';
export const ChartDependencyTimeoutMilliseconds = 10_000;

const getOptionalPresetKey = (componentConfig: ChartConfig | null): string | undefined =>
  componentConfig === null ? undefined : getPredefinedChartKey(componentConfig);

const isMetricList = (
  metric: ChartTelemetryMetric,
): metric is readonly MetricLike<TRAQIV2UIMetric>[] => Array.isArray(metric);

export const isSuccessfulChartRender = ({
  isClassificationReady = true,
  isDataLoading,
  isRequestInFlight,
  isResponseFailed,
  isUserForbidden,
  hasNoData,
}: ChartRenderStatus): boolean =>
  isClassificationReady &&
  !isDataLoading &&
  !isRequestInFlight &&
  !isResponseFailed &&
  !isUserForbidden &&
  hasNoData === false;

type ChartLoadAttempt = {
  attemptId: string;
  requestStartedAt: number;
  componentKey?: string;
  universeId?: number;
  metric: string;
  breakdownDimensions: string;
  breakdownDimensionCount: number;
  timeInterval?: string;
  expectedDataPoints: number;
  clientCacheStatus?: ClientCacheStatus;
  requestPath?: RAQIV2RequestPath;
};

/** Emits one terminal EventStream event for each chart load attempt. */
const useChartLoadTelemetry = ({
  metric,
  componentConfig,
  breakdown,
  timeSpecs,
  granularity,
  comparison,
  resource,
  timeInterval,
  requiredRenderTargetCount = 1,
}: {
  metric: ChartTelemetryMetric;
  componentConfig: ChartConfig | null;
  breakdown?: TRAQIV2Dimension[];
  timeSpecs: readonly TExplicitTimeRangeSpec[];
  granularity: ChartLoadComparisonOptions['granularity'];
  comparison?: ChartLoadComparisonOptions;
  resource: ChartResource;
  timeInterval?: string;
  requiredRenderTargetCount?: number;
}): ChartLoadTelemetryBundle => {
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { trigger: requestTrigger } = useAnalyticsRequestEligibility();
  const visibility = useAnalyticsVisibility();
  // Read through a ref so a new visibility source (a tab's gate changing with its card) doesn't
  // change the attempt callbacks' identity, which would restart the attempt.
  const currentVisibility = useRef(visibility);
  const currentRequestTrigger = useRef(requestTrigger);
  // When, during the current attempt, the chart was first visible in the real viewport. Inside a
  // deferred boundary this measures how long a person looked at the loading chart.
  const visibleSince = useRef<number | undefined>(undefined);
  const isVisibilityKnown = useRef(false);
  // A deferred chart can render cached data before it may request. Keep those renders until the
  // chart's first status after eligibility shows whether it still displays them.
  const waitingRenderStatuses = useRef(new Map<string, ChartRenderStatus>());
  const domCommittedAt = useRef<number | undefined>(undefined);
  const terminalEventSent = useRef(false);
  const lastSeenDataLoading = useRef(false);
  const hasSuccessfulRequestResult = useRef(false);
  const hasHighchartsRendered = useRef(false);
  const renderedTargets = useRef(new Set<string>());
  const currentAttempt = useRef<ChartLoadAttempt | undefined>(undefined);
  const lastSeenRequestIdentity = useRef<object | string | undefined>(undefined);
  const lastSeenRequestVersion = useRef<number | undefined>(undefined);
  const dependencyStatuses = useRef(
    new Map<ChartDependencyStatus['dependency'], ChartDependencyStatus['status']>(),
  );
  const dependencyFailures = useRef(
    new Map<
      ChartDependencyStatus['dependency'],
      Extract<ChartDependencyStatus, { status: 'failed' }>
    >(),
  );
  const getPendingDependency = useCallback(
    (): ChartLoadDependency =>
      PendingDependencyOrder.find(
        (dependency) => dependencyStatuses.current.get(dependency) === 'pending',
      ) ?? 'chartRender',
    [],
  );
  const dependencyTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const timedDependency = useRef<ChartLoadDependency | undefined>(undefined);
  const universeId = resource.type === ChartResourceType.Universe ? resource.id : undefined;

  const componentKey = getOptionalPresetKey(componentConfig);
  const metricName = useMemo(
    () =>
      isMetricList(metric)
        ? getTelemetryMetricNameFromMetricLikes(metric)
        : getTelemetryMetricNameFromMetricLike(metric),
    [metric],
  );
  const normalizedBreakdownDimensions = useMemo(
    () => [...new Set(breakdown ?? [])].sort(),
    [breakdown],
  );
  const breakdownDimensions = normalizedBreakdownDimensions.join(',');
  const expectedDataPoints = useMemo(
    () => getExpectedChartDataPoints({ timeSpecs, granularity, comparison }),
    [comparison, granularity, timeSpecs],
  );
  const attemptMetadata = useMemo(
    () => ({
      componentKey,
      universeId,
      metric: metricName,
      breakdownDimensions,
      breakdownDimensionCount: normalizedBreakdownDimensions.length,
      timeInterval,
      expectedDataPoints,
    }),
    [
      breakdownDimensions,
      componentKey,
      expectedDataPoints,
      metricName,
      normalizedBreakdownDimensions.length,
      timeInterval,
      universeId,
    ],
  );
  const getAttemptMetadata = useStableCallback(() => attemptMetadata);

  const clearDependencyTimeout = useCallback(() => {
    if (dependencyTimeout.current !== undefined) {
      clearTimeout(dependencyTimeout.current);
      dependencyTimeout.current = undefined;
    }
    timedDependency.current = undefined;
  }, []);

  const beginAttempt = useCallback(
    (startedAt = performance.now()) => {
      clearDependencyTimeout();
      terminalEventSent.current = false;
      hasSuccessfulRequestResult.current = false;
      hasHighchartsRendered.current = false;
      renderedTargets.current.clear();
      currentAttempt.current = {
        ...getAttemptMetadata(),
        attemptId: uuidService.generateRandomUuid(),
        requestStartedAt: startedAt,
      };
      const visibilityState = currentVisibility.current?.getState() ?? 'unknown';
      isVisibilityKnown.current = visibilityState !== 'unknown';
      visibleSince.current = visibilityState === 'visible' ? startedAt : undefined;
    },
    [clearDependencyTimeout, getAttemptMetadata],
  );

  const recordVisibility = useCallback((visibilityState: AnalyticsVisibilityState) => {
    if (visibilityState === 'unknown') {
      return;
    }
    const wasVisibilityUnknown = !isVisibilityKnown.current;
    isVisibilityKnown.current = true;
    const attempt = currentAttempt.current;
    if (
      visibilityState !== 'visible' ||
      visibleSince.current !== undefined ||
      attempt === undefined ||
      terminalEventSent.current
    ) {
      return;
    }
    // IntersectionObserver reports asynchronously, often after the attempt began. Content found
    // visible by the first observation was on screen when it started, so count from the start.
    visibleSince.current = wasVisibilityUnknown ? attempt.requestStartedAt : performance.now();
  }, []);

  // Runs before the attempt-setup insertion effects below, so a chart mounting under a new
  // source (a tab just selected) begins its attempt with that source's state.
  useInsertionEffect(() => {
    currentVisibility.current = visibility;
    if (visibility !== null) {
      recordVisibility(visibility.getState());
    }
  }, [recordVisibility, visibility]);

  useEffect(() => {
    if (visibility === null) {
      return undefined;
    }
    const unsubscribe = visibility.subscribe(recordVisibility);
    // A change between commit and this effect subscribing would be missed.
    recordVisibility(visibility.getState());
    return unsubscribe;
  }, [recordVisibility, visibility]);

  // Initialize before Highcharts can report a render from a descendant layout effect. A deferred
  // chart has no attempt until it becomes eligible to request data.
  useInsertionEffect(() => {
    const committedAt = performance.now();
    domCommittedAt.current = committedAt;
    if (currentRequestTrigger.current !== null) {
      beginAttempt(committedAt);
    }
  }, [beginAttempt]);

  const emitTerminalEvent = useCallback(
    (
      outcome: ChartLoadOutcome,
      options?: { error?: Error | null; blockedOn?: ChartLoadDependency },
    ) => {
      clearDependencyTimeout();
      const trigger = currentRequestTrigger.current;
      // A chart that never became eligible never loaded, so it has nothing to report.
      if (trigger === null || terminalEventSent.current) {
        return;
      }
      terminalEventSent.current = true;
      const completedAt = performance.now();
      const attempt: ChartLoadAttempt = currentAttempt.current ?? {
        ...getAttemptMetadata(),
        attemptId: uuidService.generateRandomUuid(),
        requestStartedAt: completedAt,
      };
      const errorType = getTelemetryErrorType(options?.error);
      const visibilitySource = currentVisibility.current;
      // Outside a deferred boundary visibility isn't measured, so both fields are omitted.
      const visibleWaitStartedAt =
        currentAttempt.current === undefined && visibilitySource?.getState() === 'visible'
          ? completedAt
          : visibleSince.current;
      const visibilityParameters: Record<string, string> =
        visibilitySource === null || !isVisibilityKnown.current
          ? {}
          : visibleWaitStartedAt === undefined
            ? { visibleWhileLoading: 'false' }
            : {
                visibleWhileLoading: 'true',
                visibleWaitMs: String(elapsedMilliseconds(visibleWaitStartedAt, completedAt)),
              };
      logAnalyticsTelemetryEvent(unifiedLogger, {
        eventName: AnalyticsChartLoadEventType,
        parameters: {
          schemaVersion: String(ChartLoadSchemaVersion),
          attemptId: attempt.attemptId,
          outcome,
          requestDurationMs: String(elapsedMilliseconds(attempt.requestStartedAt, completedAt)),
          ...(domCommittedAt.current === undefined
            ? {}
            : {
                domDurationMs: String(elapsedMilliseconds(domCommittedAt.current, completedAt)),
              }),
          ...(attempt.componentKey === undefined ? {} : { componentKey: attempt.componentKey }),
          ...(attempt.universeId === undefined ? {} : { universeId: String(attempt.universeId) }),
          metric: attempt.metric,
          breakdownDimensions: attempt.breakdownDimensions,
          breakdownDimensionCount: String(attempt.breakdownDimensionCount),
          ...(attempt.timeInterval === undefined ? {} : { timeInterval: attempt.timeInterval }),
          expectedDataPoints: String(attempt.expectedDataPoints),
          ...(attempt.clientCacheStatus === undefined
            ? {}
            : { clientCacheStatus: attempt.clientCacheStatus }),
          ...(attempt.requestPath === undefined ? {} : { requestPath: attempt.requestPath }),
          requestTrigger: TelemetryRequestTriggers[trigger],
          ...visibilityParameters,
          ...(options?.blockedOn === undefined ? {} : { blockedOn: options.blockedOn }),
          ...(errorType === undefined ? {} : { errorType }),
        },
      });
    },
    [clearDependencyTimeout, getAttemptMetadata, unifiedLogger],
  );
  const emitLatestTerminalEvent = useStableCallback(emitTerminalEvent);

  const startDependencyTimeout = useCallback(
    (blockedOn: ChartLoadDependency) => {
      if (dependencyTimeout.current !== undefined && timedDependency.current === blockedOn) {
        return;
      }
      clearDependencyTimeout();
      timedDependency.current = blockedOn;
      dependencyTimeout.current = setTimeout(() => {
        emitTerminalEvent('dependencyTimeout', { blockedOn });
      }, ChartDependencyTimeoutMilliseconds);
    },
    [clearDependencyTimeout, emitTerminalEvent],
  );

  const handleChartDependencyStatus = useCallback(
    (status: ChartDependencyStatus) => {
      if (status.status === 'failed') {
        dependencyStatuses.current.set(status.dependency, 'failed');
        dependencyFailures.current.set(status.dependency, status);
        if (terminalEventSent.current || !hasSuccessfulRequestResult.current) {
          return;
        }
        emitTerminalEvent('dependencyFailed', {
          blockedOn: status.dependency,
          error: status.error,
        });
        return;
      }

      dependencyStatuses.current.set(status.dependency, status.status);
      if (status.status === 'ready') {
        dependencyFailures.current.delete(status.dependency);
      }
      if (!hasSuccessfulRequestResult.current || hasHighchartsRendered.current) {
        return;
      }
      startDependencyTimeout(getPendingDependency());
    },
    [emitTerminalEvent, getPendingDependency, startDependencyTimeout],
  );

  const recordRequestStatus = useCallback(
    ({
      isDataLoading,
      isUserForbidden,
      isResponseFailed,
      hasNoData,
      error,
      isClassificationReady = true,
      isRequestInFlight = isDataLoading,
      clientCacheStatus,
      requestPath,
      getClientCacheStatus,
      requestIdentity,
      requestVersion,
    }: ChartLoadRequestStatus) => {
      let beganAttempt = false;
      if (requestIdentity !== undefined) {
        const isReplacementRequest =
          lastSeenRequestIdentity.current !== undefined &&
          lastSeenRequestIdentity.current !== requestIdentity;
        const isCacheOnlyReplacement =
          isReplacementRequest &&
          !isRequestInFlight &&
          !isDataLoading &&
          (clientCacheStatus ?? getClientCacheStatus?.()) === 'hit';
        if (
          isReplacementRequest &&
          (isRequestInFlight || !terminalEventSent.current || isCacheOnlyReplacement)
        ) {
          if (!terminalEventSent.current) {
            emitTerminalEvent('interruptedByUiChange');
          }
          beginAttempt();
          beganAttempt = true;
        }
        lastSeenRequestIdentity.current = requestIdentity;
      }

      if (requestVersion !== undefined) {
        if (
          lastSeenRequestVersion.current !== undefined &&
          lastSeenRequestVersion.current !== requestVersion
        ) {
          if (terminalEventSent.current) {
            beginAttempt();
            beganAttempt = true;
          }
        }
        lastSeenRequestVersion.current = requestVersion;
      }

      if (
        !beganAttempt &&
        (currentAttempt.current === undefined || terminalEventSent.current) &&
        !lastSeenDataLoading.current &&
        isRequestInFlight
      ) {
        beginAttempt();
      }
      lastSeenDataLoading.current = isRequestInFlight;
      if (requestPath !== undefined && currentAttempt.current !== undefined) {
        currentAttempt.current.requestPath = requestPath;
      }
      const resolvedClientCacheStatus = clientCacheStatus ?? getClientCacheStatus?.();
      if (resolvedClientCacheStatus !== undefined && currentAttempt.current !== undefined) {
        currentAttempt.current.clientCacheStatus = resolvedClientCacheStatus;
      }

      if (isDataLoading || isRequestInFlight) {
        clearDependencyTimeout();
        return;
      }
      if (isUserForbidden) {
        emitTerminalEvent('forbidden', { error });
      } else if (isResponseFailed) {
        emitTerminalEvent('responseFailed', { error });
      } else if (!isClassificationReady) {
        startDependencyTimeout('translations');
      } else if (hasNoData) {
        emitTerminalEvent('noData');
      } else if (hasNoData === false) {
        hasSuccessfulRequestResult.current = true;
        // A dependency that recovered is no longer in the map, so it can't fail this attempt.
        const dependencyFailure = dependencyFailures.current.values().next().value;
        if (dependencyFailure !== undefined) {
          emitTerminalEvent('dependencyFailed', {
            blockedOn: dependencyFailure.dependency,
            error: dependencyFailure.error,
          });
        } else if (hasHighchartsRendered.current) {
          emitTerminalEvent('success');
        } else {
          startDependencyTimeout(getPendingDependency());
        }
      }
    },
    [
      beginAttempt,
      clearDependencyTimeout,
      emitTerminalEvent,
      getPendingDependency,
      startDependencyTimeout,
    ],
  );

  const recordChartRender = useCallback(
    (status: ChartRenderStatus, target: string) => {
      const clientCacheStatus = status.clientCacheStatus ?? status.getClientCacheStatus?.();
      if (clientCacheStatus !== undefined && currentAttempt.current !== undefined) {
        currentAttempt.current.clientCacheStatus = clientCacheStatus;
      }
      renderedTargets.current.add(target);
      if (renderedTargets.current.size < requiredRenderTargetCount) {
        return;
      }
      hasHighchartsRendered.current = true;
      clearDependencyTimeout();
      if (hasSuccessfulRequestResult.current) {
        emitTerminalEvent('success');
      }
    },
    [clearDependencyTimeout, emitTerminalEvent, requiredRenderTargetCount],
  );

  const handleRAQIV2RequestResult = useCallback(
    (status: ChartLoadRequestStatus) => {
      // A waiting chart reports its status again once eligible (see the returned bundle).
      if (currentRequestTrigger.current === null) {
        return;
      }
      recordRequestStatus(status);
      if (waitingRenderStatuses.current.size === 0) {
        return;
      }
      // This is the chart's first status since it became eligible. Count a render from while it
      // waited only if the chart still shows it: not when becoming eligible started a refetch
      // (stale cache, a cached error) or replaced the request (a filter change while waiting).
      const waitingRenders = [...waitingRenderStatuses.current];
      waitingRenderStatuses.current.clear();
      if (!isSuccessfulChartRender(status)) {
        return;
      }
      waitingRenders.forEach(([target, renderStatus]) => {
        if (
          renderStatus.requestIdentity === status.requestIdentity &&
          renderStatus.requestVersion === status.requestVersion
        ) {
          recordChartRender(renderStatus, target);
        }
      });
    },
    [recordChartRender, recordRequestStatus],
  );

  const completeChartRender = useCallback(
    (status: ChartRenderStatus, target = DefaultRenderTarget) => {
      if (!isSuccessfulChartRender(status)) {
        return;
      }
      if (currentRequestTrigger.current === null) {
        waitingRenderStatuses.current.set(target, status);
        return;
      }
      // A cached result can paint before the chart's passive request effect. Adopt its
      // identity/version first so that effect cannot reset this completed render.
      handleRAQIV2RequestResult(status);
      recordChartRender(status, target);
    },
    [handleRAQIV2RequestResult, recordChartRender],
  );

  // Eligibility latches once. A deferred chart's attempt starts when it becomes eligible, so its
  // request duration excludes the wait to scroll near the viewport.
  useInsertionEffect(() => {
    const wasWaiting = currentRequestTrigger.current === null;
    currentRequestTrigger.current = requestTrigger;
    if (wasWaiting && requestTrigger !== null) {
      beginAttempt();
    }
  }, [beginAttempt, requestTrigger]);

  // Pair cleanup with the insertion-effect attempt setup. Strict Mode replays layout effects,
  // but not insertion effects: a layout cleanup would end an attempt without restarting it.
  // Keep both effects limited to refs and telemetry; refs are not attached yet, and insertion
  // effects cannot schedule state updates or read the DOM.
  useInsertionEffect(() => {
    return () => {
      emitLatestTerminalEvent('unmountWhilePending');
    };
  }, [emitLatestTerminalEvent]);

  // Charts report their request status from an effect that depends on this bundle. A new bundle
  // when the chart becomes eligible makes that effect report the status the chart now shows.
  const isRequestEligible = requestTrigger !== null;
  return useMemo(
    () => ({
      completeChartRender,
      handleChartDependencyStatus,
      handleRAQIV2RequestResult,
    }),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- eligibility must change the bundle's identity; see above.
    [
      completeChartRender,
      handleChartDependencyStatus,
      handleRAQIV2RequestResult,
      isRequestEligible,
    ],
  );
};

export default useChartLoadTelemetry;
