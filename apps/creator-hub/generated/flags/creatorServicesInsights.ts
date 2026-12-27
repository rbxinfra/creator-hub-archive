import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const isCsmExtendedMetricsEnabled = defineFlag({
    namespace: 'creator-services-insights',
    name: 'isCsmExtendedMetricsEnabled',
    defaultValue: false,
  });
export const isServerLogStructuredStackTracesEnabled = defineFlag({
    namespace: 'creator-services-insights',
    name: 'isServerLogStructuredStackTracesEnabled',
    defaultValue: false,
  });
export const isServerRegionEnabled = defineFlag({
    namespace: 'creator-services-insights',
    name: 'isServerRegionEnabled',
    defaultValue: false,
  });
