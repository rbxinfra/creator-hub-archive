import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isPromotionalTextEnabled = defineFlag({
    namespace: 'content-publishing',
    name: 'isPromotionalTextEnabled',
    defaultValue: false,
  });
export const isExperienceNameCharacterValidationEnabled = defineFlag({
    namespace: 'content-publishing',
    name: 'isExperienceNameCharacterValidationEnabled',
    defaultValue: false,
  });
