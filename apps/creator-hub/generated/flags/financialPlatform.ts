import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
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
