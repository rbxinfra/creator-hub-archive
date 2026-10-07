import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isAdsPageRedesignEnabled = defineFlag({
    namespace: 'immersive-ads',
    name: 'isAdsPageRedesignEnabled',
    defaultValue: false,
  });
export const isManagedRewardedTabEnabled = defineFlag({
    namespace: 'immersive-ads',
    name: 'isManagedRewardedTabEnabled',
    defaultValue: false,
  });
export const isInGameTemplatePlacementEnabled = defineFlag({
    namespace: 'immersive-ads',
    name: 'isInGameTemplatePlacementEnabled',
    defaultValue: false,
  });
export const managedRewardedCtrBenchmarkLow = defineFlag({
    namespace: 'immersive-ads',
    name: 'managedRewardedCtrBenchmarkLow',
    defaultValue: 0.01,
  });
export const managedRewardedCtrBenchmarkHigh = defineFlag({
    namespace: 'immersive-ads',
    name: 'managedRewardedCtrBenchmarkHigh',
    defaultValue: 0.05,
  });
export const isRewardItemAnalyticsEnabled = defineFlag({
    namespace: 'immersive-ads',
    name: 'isRewardItemAnalyticsEnabled',
    defaultValue: false,
  });
