import { useCallback } from 'react';
import type { TranslationDescriptor } from '@rbx/creator-analytics/core';
import type { TWrappedUseTranslationResult } from '@modules/analytics-translations/types';
import { descriptorToTranslationKey } from '../utils/descriptorToTranslationKey';

export default function useAnalyticsDescriptorTranslate(
  translate: TWrappedUseTranslationResult['translate'],
) {
  return useCallback(
    (descriptor: TranslationDescriptor, params?: Readonly<Record<string, string>>) =>
      translate(descriptorToTranslationKey(descriptor), params),
    [translate],
  );
}
