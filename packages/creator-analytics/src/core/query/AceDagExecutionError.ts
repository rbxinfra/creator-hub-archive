import type { AnalyticsQueryGatewayDagErrorCode } from '../client/gatewayClient';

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

const ERROR_METADATA = {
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

/** Structured fields mirror DagError in ACE’s dag.proto. UI uses normalized context;
 * retain rawContext separately for Sentry and operator diagnostics. */
export class AceDagExecutionError extends Error {
  readonly source: AceDagExecutionErrorSource;

  code: AnalyticsQueryGatewayDagErrorCode | undefined;

  severity: string | undefined;

  nodeId: string | undefined;

  suggestion: string | undefined;

  operationId: string | undefined;

  context: AceDagExecutionErrorContext | undefined;

  rawContext: AceDagExecutionErrorRawContext | undefined;

  // ACE can report authorization failures as internal errors.
  get isAuthorizationError(): boolean {
    return (
      this.code === 'ERROR_CODE_UNAUTHORIZED' || this.message.includes('Authorization check failed')
    );
  }

  constructor(
    details: AceDagExecutionErrorDetails,
    source: AceDagExecutionErrorSource = 'generic',
  ) {
    super(`${ERROR_METADATA[source].messagePrefix}: ${details.message}`);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = ERROR_METADATA[source].name;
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
