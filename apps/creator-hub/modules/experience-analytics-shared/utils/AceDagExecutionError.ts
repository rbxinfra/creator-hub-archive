import type { AnalyticsQueryGatewayDagErrorCode } from '@modules/clients/analytics/analyticsQueryGateway';

export type AceDagComplexityLimitKind = 'nodes' | 'query_nodes' | 'depth' | 'cost';

export type AceDagComplexityContext =
  | { kind: 'nodes'; actual?: string; max?: string }
  | { kind: 'query_nodes'; actual?: string; max?: string }
  | { kind: 'depth'; actual?: string; max?: string }
  | { kind: 'cost'; actual?: string; max?: string }
  | { kind: 'unknown'; actual?: string; max?: string };

export type AceDagExecutionErrorContext = {
  complexity?: AceDagComplexityContext;
};

export type AceDagExecutionErrorRawContext = Record<string, string>;

export type AceDagExecutionErrorSource = 'generic' | 'computed-metric' | 'variant-fanout' | 'rank';

export type AceDagExecutionErrorDetails = {
  message: string;
  code: AnalyticsQueryGatewayDagErrorCode | undefined;
  severity: string | undefined;
  nodeId: string | undefined;
  suggestion: string | undefined;
  operationId: string | undefined;
  context?: AceDagExecutionErrorContext | undefined;
  rawContext?: AceDagExecutionErrorRawContext | undefined;
};

// Shared base for failures originating in the Analytics Composition Engine
// (ACE) DAG execution path. Computed-metric, metric-variant fanout, and
// TopN/rank DAGs all go through `makeACERequest`, so they share this typed
// error so `useApiRequest` (Sentry tagging + graceful failure) and the chart
// abnormal-state mapper can route any ACE failure uniformly via
// `isAceDagExecutionError`. A source discriminant sets a kind-specific `name`
// and message prefix so operator/Sentry-facing output stays accurate (e.g. a
// variant fanout failure is not mislabeled as a computed-metric failure).
//
// Structured fields (`code`, `severity`, `nodeId`, `suggestion`,
// `operationId`, and the normalized `context`) come from `DagError` on the wire
// (see ACE's `dag.proto`). `code` is the openapi-typescript `ErrorCode` literal
// union so consumers get compile-time typo protection. The raw context is
// retained separately for Sentry; UI consumers use the normalized structure.
const errorMetadata = {
  generic: {
    name: 'AceDagExecutionError',
    messagePrefix: 'ACE DAG execution failed',
  },
  'computed-metric': {
    name: 'ComputedMetricDagExecutionError',
    messagePrefix: 'Computed metric execution failed',
  },
  'variant-fanout': {
    name: 'VariantFanoutDagExecutionError',
    messagePrefix: 'Metric variant fanout execution failed',
  },
  rank: {
    name: 'RankDagExecutionError',
    messagePrefix: 'Rank/TopN DAG execution failed',
  },
} satisfies Record<AceDagExecutionErrorSource, { name: string; messagePrefix: string }>;

export default class AceDagExecutionError extends Error {
  readonly source: AceDagExecutionErrorSource;

  code: AnalyticsQueryGatewayDagErrorCode | undefined;

  severity: string | undefined;

  nodeId: string | undefined;

  suggestion: string | undefined;

  operationId: string | undefined;

  context: AceDagExecutionErrorContext | undefined;

  rawContext: AceDagExecutionErrorRawContext | undefined;

  get isAuthorizationError(): boolean {
    // ACE can report metric authorization failures as internal errors.
    return (
      this.code === 'ERROR_CODE_UNAUTHORIZED' || this.message.includes('Authorization check failed')
    );
  }

  constructor(
    details: AceDagExecutionErrorDetails,
    source: AceDagExecutionErrorSource = 'generic',
  ) {
    super(`${errorMetadata[source].messagePrefix}: ${details.message}`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = errorMetadata[source].name;
    this.source = source;
    this.code = details.code;
    this.severity = details.severity;
    this.nodeId = details.nodeId;
    this.suggestion = details.suggestion;
    this.operationId = details.operationId;
    this.context = details.context;
    this.rawContext = details.rawContext;
  }
}

export const isAceDagExecutionError = (error: unknown): error is AceDagExecutionError =>
  error instanceof AceDagExecutionError;
