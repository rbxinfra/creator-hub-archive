import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isUpdatedPublishingFlowEnabled = defineFlag({
    namespace: 'creator-platform',
    name: 'isUpdatedPublishingFlowEnabled',
    defaultValue: false,
  });
export const tryOnWebButtonEnabled = defineFlag({
    namespace: 'creator-platform',
    name: 'tryOnWebButtonEnabled',
    defaultValue: false,
  });
