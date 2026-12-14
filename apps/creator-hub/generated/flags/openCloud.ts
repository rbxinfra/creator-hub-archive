import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isApiKeyPrefillEnabled = defineFlag({
    namespace: 'open-cloud',
    name: 'isApiKeyPrefillEnabled',
    defaultValue: false,
  });
export const isUniverseCreatorTargetsEnabled = defineFlag({
    namespace: 'open-cloud',
    name: 'isUniverseCreatorTargetsEnabled',
    defaultValue: false,
  });
