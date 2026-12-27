import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isQueueServiceAnalyticsEnabled = defineFlag({
    namespace: 'extended-services',
    name: 'isQueueServiceAnalyticsEnabled',
    defaultValue: false,
  });
export const isBadgeServiceAnalyticsEnabled = defineFlag({
    namespace: 'extended-services',
    name: 'isBadgeServiceAnalyticsEnabled',
    defaultValue: false,
  });
