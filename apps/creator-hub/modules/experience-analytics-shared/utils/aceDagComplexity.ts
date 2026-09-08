import type { AnalyticsQueryGatewayDagErrorContext } from '@modules/clients/analytics/analyticsQueryGateway';
import type { AceDagComplexityContext } from './AceDagExecutionError';

const aceDagComplexityContextKeys = {
  limitKind: 'limit_kind',
  actual: 'actual',
  max: 'max',
} as const;

const toSafeBound = (value: string | null | undefined): string | undefined => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return undefined;
  }
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue >= 0 ? value : undefined;
};

export const parseAceDagComplexityContext = (
  context: AnalyticsQueryGatewayDagErrorContext | undefined,
): AceDagComplexityContext | undefined => {
  if (!context) {
    return undefined;
  }

  const bounds = {
    actual: toSafeBound(context[aceDagComplexityContextKeys.actual]),
    max: toSafeBound(context[aceDagComplexityContextKeys.max]),
  };

  const limitKind = context[aceDagComplexityContextKeys.limitKind];
  if (limitKind === undefined) {
    return undefined;
  }

  switch (limitKind) {
    case 'nodes':
      return { kind: 'nodes', ...bounds };
    case 'query_nodes':
      return { kind: 'query_nodes', ...bounds };
    case 'depth':
      return { kind: 'depth', ...bounds };
    case 'cost':
      return { kind: 'cost', ...bounds };
    default:
      return { kind: 'unknown', ...bounds };
  }
};
