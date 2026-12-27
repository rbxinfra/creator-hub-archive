import { AnalyticsTranslationNamespace } from '@rbx/creator-analytics/configured';
import type {
  PendingTranslationFormatter,
  TranslationDescriptor,
} from '@rbx/creator-analytics/core';
import type {
  TPendingTranslationFunction,
  TranslationKey,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import {
  translationKey,
  translationKeyWithoutNamespace,
} from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';

export const descriptorToTranslationKey = (descriptor: TranslationDescriptor): TranslationKey => {
  if (descriptor.namespace === undefined) {
    return translationKeyWithoutNamespace(descriptor.key);
  }
  if (isValidEnumValue(TranslationNamespace, descriptor.namespace)) {
    return translationKey(descriptor.key, descriptor.namespace);
  }
  if (isValidEnumValue(AnalyticsTranslationNamespace, descriptor.namespace)) {
    return { key: descriptor.key, namespace: descriptor.namespace };
  }
  // Config and inline SDUI descriptors are not restricted to Creator Hub namespaces.
  // Surface typos during development without taking down production charts.
  if (process.env.NODE_ENV !== 'production') {
    throw new Error(
      `Unknown analytics translation namespace '${descriptor.namespace}' for '${descriptor.key}'`,
    );
  }
  return translationKeyWithoutNamespace(descriptor.key);
};

// Codegen quota labels use analytics namespaces with the same string values
// as TranslationNamespace. Validate before passing one to translationKey;
// an unrecognized namespace should omit the label, not produce an unscoped key.
export const strictDescriptorToTranslationKey = (
  descriptor: TranslationDescriptor,
): TranslationKey | undefined => {
  if (descriptor.namespace === undefined) {
    return undefined;
  }
  if (isValidEnumValue(TranslationNamespace, descriptor.namespace)) {
    return translationKey(descriptor.key, descriptor.namespace);
  }
  return undefined;
};

export const toCorePendingTranslation =
  (pending: TPendingTranslationFunction): PendingTranslationFormatter =>
  (english, description, descriptor, params) =>
    pending(english, description, descriptorToTranslationKey(descriptor), params);

export const toCoreTranslate =
  (translate: TranslationKeyToFormattedText) =>
  (descriptor: TranslationDescriptor, params?: Readonly<Record<string, string | number>>) =>
    translate(
      descriptorToTranslationKey(descriptor),
      params && Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    );
