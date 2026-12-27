import { captureException } from '@sentry/nextjs';
import { isRAQIQueryError } from '@rbx/analytics-query-gateway-helpers';
import {
  AnalyticsValidationError,
  AnalyticsValidationErrorType,
  type AnalyticsHostErrorContext,
} from '@rbx/creator-analytics/core';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import { getResponseFromError } from '@modules/clients/utils';
import { isAceDagExecutionError } from '../utils/AceDagExecutionError';
import { isAnalyticsAbortError } from '../utils/isAnalyticsAbortError';
import { isAnalyticsFetchError } from './analyticsQueryPolicy';

const reportAnalyticsRequestError = (
  error: unknown,
  context: AnalyticsHostErrorContext = { scope: 'request' },
): void => {
  if (isAnalyticsAbortError(error)) {
    return;
  }
  const { scope } = context;
  if (scope === 'template') {
    // Match chart requests: HTTP responses and network errors are handled by the transport.
    if (context.stage === 'fetch' && context.fetchKind !== 'unknown') {
      return;
    }
    // Transport and validation exceptions may include draft content. Only report the stage.
    captureException(new Error(`Analytics template ${context.stage} failed`), {
      tags: { module: 'analytics', analyticsFailureScope: scope, templateStage: context.stage },
    });
    return;
  }
  const responseError = getResponseFromError(error);
  if (responseError) {
    return;
  }

  const partialTags = scope === 'request' ? {} : { analyticsFailureScope: scope };
  if (error instanceof AnalyticsValidationError) {
    // NOTE(gperkins@20251202): This happens when a request is invalid
    // (e.g. unsupported filter/breakdown dimension or granularity)
    // This is somewhat commonplace in e.g. custom dashboards,
    // where metrics with different supported dimensions are used on a single page.
    // UI-facing message is picked by genericChartStateToChartAbnormalState.
    //
    // TODO(gperkins@20251202): DSA-5144: Handle the various errors more specifically in the UI
    if (error.type === AnalyticsValidationErrorType.InvalidOtherSeriesSelection) {
      // Unlike the cases above, chart code builds this selection, so a chart
      // that starts hitting it is a bug we want to hear about.
      captureException(error, {
        tags: {
          module: 'analytics',
          errorType: 'RAQIV2ValidationError',
          raqiV2ValidationErrorType: error.type,
          ...partialTags,
        },
        extra: {
          metric: error.metric,
          dimension: error.dimension,
        },
      });
    }
    return;
  }

  if (isRAQIQueryError(error)) {
    // UI-facing message is picked by genericChartStateToChartAbnormalState;
    // we only log to Sentry here. Tags stay bounded-cardinality (safe to
    // aggregate); identifiers go on `extra`.
    //
    // `raqiValidationField` is the bounded classifier for validation
    // failures: its values are exactly the members of
    // `RAQIQueryValidationField` (handful of short strings) plus `'none'`
    // when the backend didn't attribute the failure to a specific field.
    // This replaces a prior per-case boolean tag; new validation variants
    // get coverage for free when the proto enum grows.
    captureException(error, {
      tags: {
        module: 'analytics',
        errorType: 'RAQIQueryError',
        ...partialTags,
        raqiQueryErrorCode: error.code,
        raqiQueryErrorCodeKnown: error.isKnownCode,
        raqiValidationField: error.validationDetails?.field ?? 'none',
      },
      extra: {
        operationPath: error.operationPath,
        backendMessage: error.message,
        validationDetails: error.validationDetails,
      },
    });
    return;
  }

  if (isAceDagExecutionError(error)) {
    if (error.isAuthorizationError) {
      return;
    }
    // Known ACE DAG execution failure (computed metric, variant fanout,
    // TopN / rank, L7 smoothing, or the generic base for callers that
    // don't specialize). The chart abnormal-state mapper renders
    // ACE-specific copy; Sentry gets structured fields for triage. Tags
    // stay bounded-cardinality (safe to aggregate); identifiers go on
    // `extra`. `errorType` and `aceLimitKind` are bounded fields that
    // keep the ACE failure kinds distinguishable in Sentry, and
    // `aceFailureScope` distinguishes a failed primary request from a
    // dropped node or an optional comparison/annotation backed by ACE.
    captureException(error, {
      tags: {
        module: 'analytics',
        errorType: error.name,
        aceErrorCode: error.code ?? 'none',
        aceErrorSeverity: error.severity ?? 'none',
        aceLimitKind: error.context?.complexity?.kind ?? 'none',
        aceFailureScope: scope,
      },
      extra: {
        operationId: error.operationId,
        nodeId: error.nodeId,
        suggestion: error.suggestion,
        backendMessage: error.message,
        context: error.rawContext,
      },
    });
    return;
  }

  if (isAnalyticsFetchError(error)) {
    // Network error - already logged by SentryMiddleware.onError
    // (It may have been ignored due to the ignoreErrors list in init.ts)
    // We already set the error state and there is no additional logging needed
    return;
  }

  if (scope === 'annotation' || scope === 'comparison') {
    captureException(error, { tags: { module: 'analytics', ...partialTags } });
    return;
  }

  // This is some remaining unknown issue and we probably want to hear about it
  logAnalyticsError('Unknown analytics request error:', error);
};

export default reportAnalyticsRequestError;
