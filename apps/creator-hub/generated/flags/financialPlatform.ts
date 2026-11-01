import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const showDevExWithholdingAmount = defineFlag({
    namespace: 'financial-platform',
    name: 'ShowDevExWithholdingAmount',
    defaultValue: 100,
  });
export const showOct20ShutoffBanner = defineFlag({
    namespace: 'financial-platform',
    name: 'ShowOct20ShutoffBanner',
    defaultValue: false,
  });
export const isTaxDocumentationOpenToDevexEligible = defineFlag({
    namespace: 'financial-platform',
    name: 'isTaxDocumentationOpenToDevexEligible',
    defaultValue: false,
  });
export const isTaxFormDeliveryConsentEnabled = defineFlag({
    namespace: 'financial-platform',
    name: 'isTaxFormDeliveryConsentEnabled',
    defaultValue: false,
  });
export const taxFormDeliveryConsentRolloutPercentage = defineFlag({
    namespace: 'financial-platform',
    name: 'taxFormDeliveryConsentRolloutPercentage',
    defaultValue: 100,
  });
export const devexFinancialPolicyRolloutPercentage = defineFlag({
    namespace: 'financial-platform',
    name: 'devexFinancialPolicyRolloutPercentage',
    defaultValue: 0,
  });
