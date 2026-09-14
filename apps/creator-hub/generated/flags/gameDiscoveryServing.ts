import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isAcquisitionThumbnailUpsellEnabled = defineFlag({
    namespace: 'game-discovery-serving',
    name: 'isAcquisitionThumbnailUpsellEnabled',
    defaultValue: false,
  });
export const isHomeAcquisitionSignalsLayoutRefreshEnabled = defineFlag({
    namespace: 'game-discovery-serving',
    name: 'isHomeAcquisitionSignalsLayoutRefreshEnabled',
    defaultValue: false,
  });
