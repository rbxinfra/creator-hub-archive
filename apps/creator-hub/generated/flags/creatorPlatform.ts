import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isAgenticAccessEnabled = defineFlag({
    namespace: 'creator-platform',
    name: 'isAgenticAccessEnabled',
    defaultValue: false,
  });
export const isTcsNoticeEnabled = defineFlag({
    namespace: 'creator-platform',
    name: 'isTcsNoticeEnabled',
    defaultValue: false,
  });
export const isCreationsNavigationReorderEnabled = defineFlag({
    namespace: 'creator-platform',
    name: 'isCreationsNavigationReorderEnabled',
    defaultValue: false,
  });
export const tryOnWebButtonEnabled = defineFlag({
    namespace: 'creator-platform',
    name: 'tryOnWebButtonEnabled',
    defaultValue: false,
  });
