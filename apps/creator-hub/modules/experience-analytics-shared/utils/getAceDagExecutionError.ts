import type { AnalyticsQueryGatewayExecuteDagResult } from '@modules/clients/analytics/analyticsQueryGateway';
import { parseAceDagComplexityContext } from './aceDagComplexity';
import type { AceDagExecutionErrorDetails } from './AceDagExecutionError';

const toStringValue = (value: unknown): string | undefined => {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return undefined;
};

// Reads the first DagError off the executeDag response and projects its
// structured fields into the shared ACE error details shape. Used by every
// `makeACERequest` surface. `code` is already the generator `ErrorCode`
// union on the wire; empty or missing values become `undefined`. DSA-5742's
// structured `context` map is normalized once at this boundary: UI consumers
// receive typed complexity details while Sentry retains the raw string map.
const getAceDagExecutionError = (
  response: AnalyticsQueryGatewayExecuteDagResult,
): AceDagExecutionErrorDetails | null => {
  const generatedError = response.result?.errors?.find(
    (entry) => toStringValue(entry.message) ?? toStringValue(entry.code),
  );
  if (!generatedError) {
    return null;
  }

  const rawContext = generatedError.context
    ? Object.fromEntries(
        Object.entries(generatedError.context).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      )
    : undefined;
  const complexity = parseAceDagComplexityContext(generatedError.context);

  return {
    message:
      toStringValue(generatedError.message) ??
      toStringValue(generatedError.code) ??
      'ACE DAG execution failed',
    code: generatedError.code,
    severity: toStringValue(generatedError.severity),
    nodeId: toStringValue(generatedError.nodeId),
    suggestion: toStringValue(generatedError.suggestion),
    operationId: toStringValue(response.operationId),
    context: complexity ? { complexity } : undefined,
    rawContext,
  };
};

export default getAceDagExecutionError;
