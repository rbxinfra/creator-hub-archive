import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const imageLocalizationSettingsEnabled = defineFlag({
    namespace: 'localization',
    name: 'imageLocalizationSettingsEnabled',
    defaultValue: false,
  });
export const imageTranslationAllowlist = defineFlag({
    namespace: 'localization',
    name: 'imageTranslationAllowlist',
    defaultValue: false,
  });
