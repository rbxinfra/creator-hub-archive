import type { RobloxApiBillingModelsResponseDevexEligibilityDecisionResponse } from '@rbx/client-billing/v1';
import { DevexEligibilityApi } from '@rbx/client-billing/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

export const TAX_ONBOARDING_INCOMPLETE = 'DEV_EX_INELIGIBILITY_REASON_TAX_ONBOARDING_INCOMPLETE';

const api = new DevexEligibilityApi(createClientConfiguration('billing', 'bedev1'));

export const getDevexEligibility = async (
  options?: RequestInit,
): Promise<RobloxApiBillingModelsResponseDevexEligibilityDecisionResponse> => {
  const response = await api.v1DeveloperExchangeEligibilityGet(options);
  const decision = response?.decision;

  // Generated clients deserialize responses without validating the policy decision at runtime.
  if (
    typeof decision?.isEligible !== 'boolean' ||
    (decision.isEligible && decision.ineligibilityReason !== undefined) ||
    (decision.ineligibilityReason !== undefined && typeof decision.ineligibilityReason !== 'string')
  ) {
    throw new Error('DevEx eligibility response is invalid');
  }

  return decision;
};
