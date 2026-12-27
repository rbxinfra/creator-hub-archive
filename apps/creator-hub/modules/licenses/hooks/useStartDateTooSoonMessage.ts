import { useCallback } from 'react';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/** Returns a formatter that builds the "start date too soon" error from the earliest selectable start date. */
export default function useStartDateTooSoonMessage(): (earliestStartDate: Date) => string {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { locale } = useLocalization();
  const resolvedLocale = locale ?? Locale.English;

  return useCallback(
    (earliestStartDate: Date) =>
      tPendingTranslation(
        'Choose a start date on or after {startDate}.',
        'Error shown when the selected license start date is earlier than the earliest allowed start date. {startDate} is that earliest date.',
        translationKey('Error.StartDateTooSoon', TranslationNamespace.Licenses),
        {
          startDate: earliestStartDate.toLocaleDateString(resolvedLocale, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
        },
        // Show the English copy in production until the key is published.
        { fallbackToEnglishWhenMissing: true },
      ),
    [tPendingTranslation, resolvedLocale],
  );
}
