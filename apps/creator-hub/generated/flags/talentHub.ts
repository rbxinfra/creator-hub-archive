import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const enableTalentHubV2 = defineFlag({
    namespace: 'talent-hub',
    name: 'enableTalentHubV2',
    defaultValue: false,
  });
export const enableTalentHubV2M2 = defineFlag({
    namespace: 'talent-hub',
    name: 'enableTalentHubV2M2',
    defaultValue: false,
  });
