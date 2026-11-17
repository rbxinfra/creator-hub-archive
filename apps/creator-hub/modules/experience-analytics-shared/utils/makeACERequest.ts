import {
  pollAnalyticsOperation,
  type RAQIClientOptions,
  RAQIQueryError,
  type PollableOperation,
} from '@rbx/analytics-query-gateway-helpers';
import { NodeType as AceNodeType } from '@rbx/client-analytics-query-gateway/v1';
import type {
  AnalyticsQueryGatewayClientWrapper,
  AnalyticsQueryGatewayExecuteDagRequest,
  AnalyticsQueryGatewayExecuteDagResult,
} from '@modules/clients/analytics/analyticsQueryGateway';
import reportAnalyticsRequestError from '../hooks/reportAnalyticsRequestError';
import AceDagExecutionError, { type AceDagExecutionErrorSource } from './AceDagExecutionError';
import type { RAQIV2QueryResponses } from './combineRAQIV2QueryResponses';
import adaptExecuteDagResponseToRAQIV2Result from './computedMetrics/adaptExecuteDagResponseToRAQIV2Result';
import getAceDagExecutionError from './getAceDagExecutionError';

const aceDagExecutionPollOptions: RAQIClientOptions = {
  maxAttempts: 6,
  initialPollingInterval: 300,
  maxAccumulativeDelayToStartBackoff: 1200,
};

export type ACERequestClients = {
  platformGatewayRAQIClient: Pick<AnalyticsQueryGatewayClientWrapper, 'executeDag'>;
  signal?: AbortSignal;
};

export type DagResultAdapter<TResult> = (
  response: AnalyticsQueryGatewayExecuteDagResult,
) => TResult | null;

export type MakeACERequestOptions = {
  /**
   * Labels DAG execution failures for the calling surface. Defaults to the
   * generic source so a caller that forgets to opt in gets the safe "request
   * failed" copy.
   */
  executionErrorSource?: AceDagExecutionErrorSource;
  /** Projects a successful DAG response into the RAQI-shaped response. */
  adaptResult?: DagResultAdapter<RAQIV2QueryResponses>;
  /**
   * Query/output node ids whose failure drops their output instead of failing
   * the request, as long as every other output node produced values. The
   * dropped error is still reported to Sentry as an optional-node failure.
   */
  optionalNodeIds?: readonly string[];
  /** Called when optional nodes fail and the request continues without them. */
  onOptionalNodeFailure?: () => void;
};

const toPollingOperation = (
  response: AnalyticsQueryGatewayExecuteDagResult,
): AnalyticsQueryGatewayExecuteDagResult & PollableOperation => {
  const hasExecutionError = (response.result?.errors?.length ?? 0) > 0;
  const hasOutputs = Boolean(response.result?.outputs?.length);
  // Mark the operation done when polling should stop. We deliberately do NOT
  // synthesize `operation.error` for DAG execution failures — doing so would
  // cause `poll()` to throw a generic `RAQIQueryError` before the projection
  // callback runs, losing the structured DAG error details (code, severity,
  // suggestion, operationId) that downstream consumers rely on (Sentry tags,
  // chart abnormal-state mapper). Instead, the projection callback inspects
  // the response and throws a typed, ACE-specific error when needed (see
  // `makeACERequest` below).
  const done = response.pending === false || hasOutputs || hasExecutionError;
  return {
    ...response,
    done,
  };
};

/**
 * Returns the response without its optional outputs when only optional nodes
 * failed and every required output node produced values, otherwise `null`.
 * Required outputs are the DAG's output nodes outside `optionalNodeIds`.
 */
const dropFailedOptionalNodes = (
  dagRequest: AnalyticsQueryGatewayExecuteDagRequest,
  response: AnalyticsQueryGatewayExecuteDagResult,
  optionalNodeIds: ReadonlySet<string>,
): AnalyticsQueryGatewayExecuteDagResult | null => {
  const errors = response.result?.errors;
  const outputs = response.result?.outputs;
  const requiredOutputIds = (dagRequest.graph?.nodes ?? [])
    .filter((node) => node.type === AceNodeType.Output)
    .map((node) => node.id)
    .filter((id): id is string => id != null && !optionalNodeIds.has(id));
  if (
    !errors?.length ||
    requiredOutputIds.length === 0 ||
    !errors.every((error) => error.nodeId != null && optionalNodeIds.has(error.nodeId)) ||
    !requiredOutputIds.every((id) =>
      outputs?.some((output) => output.nodeId === id && output.timeSeries?.values != null),
    )
  ) {
    return null;
  }
  return {
    ...response,
    result: {
      ...response.result,
      errors: [],
      outputs: outputs?.filter(
        (output) => output.nodeId == null || !optionalNodeIds.has(output.nodeId),
      ),
    },
  };
};

export const executeDagRequest = async <TResult>(
  clients: ACERequestClients,
  dagRequest: AnalyticsQueryGatewayExecuteDagRequest,
  adaptResult: DagResultAdapter<TResult>,
  emptyResultMessage = 'ACE DAG execution did not produce any query results',
): Promise<TResult> => {
  return pollAnalyticsOperation(
    async () => {
      const response = await clients.platformGatewayRAQIClient.executeDag(dagRequest);
      return toPollingOperation(response);
    },
    (operation) => {
      const adaptedResult = adaptResult(operation);
      if (adaptedResult == null) {
        throw new Error(emptyResultMessage);
      }
      return adaptedResult;
    },
    aceDagExecutionPollOptions,
    clients.signal,
  );
};

const makeACERequest = async (
  clients: ACERequestClients,
  dagRequest: AnalyticsQueryGatewayExecuteDagRequest,
  {
    executionErrorSource = 'generic',
    adaptResult = adaptExecuteDagResponseToRAQIV2Result,
    optionalNodeIds = [],
    onOptionalNodeFailure,
  }: MakeACERequestOptions = {},
): Promise<RAQIV2QueryResponses> => {
  const optionalNodeIdSet = new Set(optionalNodeIds);
  try {
    return await executeDagRequest(clients, dagRequest, (response) => {
      const optionalNodeResponse =
        optionalNodeIdSet.size > 0
          ? dropFailedOptionalNodes(dagRequest, response, optionalNodeIdSet)
          : null;
      if (optionalNodeResponse) {
        // Keep the healthy required outputs, but still report the dropped
        // error so optional-node failures stay visible (and separable) in Sentry.
        const optionalNodeError = getAceDagExecutionError(response);
        if (optionalNodeError) {
          reportAnalyticsRequestError(
            new AceDagExecutionError(optionalNodeError, executionErrorSource),
            { isOptionalNodeFailure: true },
          );
        }
        onOptionalNodeFailure?.();
        return adaptResult(optionalNodeResponse);
      }
      // Surface DAG execution failures as a typed ACE error before the
      // happy-path adapter runs. Pre-DSA-5741 this surface synthesized a
      // string error in `toPollingOperation`, which `poll()` raised as
      // `RAQIQueryError`, which was rewrapped here as a bare `TypeError` —
      // and that propagated through `useApiRequest` as an "unknown error",
      // surfacing as a Next.js runtime error overlay (page crash) rather
      // than a graceful chart abnormal state. The typed subclass routes
      // through `useApiRequest`'s `isAceDagExecutionError` branch (Sentry
      // tags + `setResponseFailure`) and the chart abnormal-state mapper
      // renders ACE-specific copy.
      const executionError = getAceDagExecutionError(response);
      if (executionError) {
        throw new AceDagExecutionError(executionError, executionErrorSource);
      }
      return adaptResult(response);
    });
  } catch (err) {
    // Defensive backstop: `pollAnalyticsOperation` raises any `operation.error`
    // as a generic `RAQIQueryError`. The `toPollingOperation` above no longer
    // synthesizes that error for execution failures (so this branch shouldn't
    // fire in practice), but if a backend response shape changes and one slips
    // through — or if the underlying polling contract changes — rewrap it as a
    // typed ACE error rather than letting an opaque `RAQIQueryError` reach the
    // UI layer.
    if (err instanceof RAQIQueryError) {
      throw new AceDagExecutionError(
        {
          message: err.message,
          code: undefined,
          severity: undefined,
          nodeId: undefined,
          suggestion: undefined,
          operationId: err.operationPath,
        },
        executionErrorSource,
      );
    }
    throw err;
  }
};

export default makeACERequest;
