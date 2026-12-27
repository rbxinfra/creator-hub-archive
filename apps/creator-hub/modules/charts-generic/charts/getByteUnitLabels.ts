import type { CoreByteUnit } from '@rbx/creator-analytics/core';
import makeTPendingTranslation from '@modules/analytics-translations/tPendingTranslation';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/**
 * Translated suffixes for byte sizes, keyed by unit, for `CoreNumberFormattingSpec.byteUnitLabels`.
 * Suffixes whose keys are still pending fall back to English, so a chart never shows a raw key.
 */
const getByteUnitLabels = (
  translate: TranslationKeyToFormattedText,
): Record<CoreByteUnit, string> => {
  // Formatting runs outside React, so there is no `ready` flag; a missing label falls back below.
  const tPendingTranslation = makeTPendingTranslation({ ready: true, translate });
  return {
    B: tPendingTranslation(
      'B',
      'Unit suffix for bytes that follows a number e.g. "512 B"',
      translationKey('Label.BytesShortSuffix', TranslationNamespace.Analytics),
      undefined,
      { fallbackToEnglishWhenMissing: true },
    ),
    KB: translate(translationKey('Label.KilobytesSuffix', TranslationNamespace.Analytics)),
    MB: translate(translationKey('Label.MegabytesSuffix', TranslationNamespace.Analytics)),
    GB: translate(translationKey('Label.GigabytesSuffix', TranslationNamespace.Analytics)),
    TB: tPendingTranslation(
      'TB',
      'Unit suffix for terabytes that follows a number e.g. "1.5 TB"',
      translationKey('Label.TerabytesSuffix', TranslationNamespace.Analytics),
      undefined,
      { fallbackToEnglishWhenMissing: true },
    ),
    PB: tPendingTranslation(
      'PB',
      'Unit suffix for petabytes that follows a number e.g. "1.5 PB"',
      translationKey('Label.PetabytesSuffix', TranslationNamespace.Analytics),
      undefined,
      { fallbackToEnglishWhenMissing: true },
    ),
  };
};

export default getByteUnitLabels;
