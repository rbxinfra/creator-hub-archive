import type { UnifiedLogger } from '@rbx/unified-logger';
import type { TaxTelemetryStatus } from '../../taxes/utils/taxTelemetry';

export type TaxHubNavigationSource = 'devex_banner' | 'cash_out_banner' | 'devex_cash_out';

export const getTaxHubRoute = (source: TaxHubNavigationSource) =>
  `/dashboard/devex/taxes?source=${source}`;

export type TaxImpressionStatus =
  | TaxTelemetryStatus
  | 'loading'
  | 'unknown'
  | 'unavailable'
  | 'not_requested';
export type DevexEligibilityTelemetry = {
  cash_out_allowed: string;
  tax_blocked: string;
  blocked_only_by_tax: string;
  otherwise_allowed: string;
  ineligibility_reason: string;
};

export type DevexCashOutAttempt = {
  id: string;
  context: Record<string, string>;
};

export function logDevexCashOutStep(
  logger: Pick<UnifiedLogger, 'logImpressionEvent'>,
  attempt: DevexCashOutAttempt | undefined,
  event:
    | { step: 'started' | 'cancelled' }
    | ({ step: 'validation_failed' } & Record<string, string>)
    | { step: 'submit_attempted'; submission_id: string }
    | { step: 'submit_succeeded'; submission_id: string; duration_ms: string }
    | {
        step: 'submit_failed';
        submission_id: string;
        duration_ms: string;
        failure_reason: string;
      },
) {
  if (!attempt || process.env.buildTarget !== 'global') {
    return;
  }
  logger.logImpressionEvent({
    eventName: 'devex_cash_out_funnel',
    parameters: { ...attempt.context, ...event, attempt_id: attempt.id },
    tags: ['tax-hub'],
  });
}

export function logDevexTaxEntryClick(
  logger: Pick<UnifiedLogger, 'logClickEvent'>,
  {
    taxStatus,
    eligibility,
  }: {
    taxStatus: TaxImpressionStatus;
    eligibility?: DevexEligibilityTelemetry;
  },
) {
  logger.logClickEvent({
    eventName: 'tax_hub_entry_click',
    parameters: {
      entry_point: 'devex_cash_out',
      action: 'view',
      tax_status: taxStatus,
      ...eligibility,
    },
  });
}
