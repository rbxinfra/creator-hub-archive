import { useMemo } from 'react';
import { dateTimeFormatter } from '@rbx/core';
import { Locale, type TTranslationKey, useLocalization, useTranslation } from '@rbx/intl';
import type { Violation } from '@modules/clients/creatorTransparency';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/** Needs the `NotApproved` namespace loaded by the calling component. */
const useViolationText = () => {
  const { translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
  const dateLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);

  return useMemo(() => {
    const formatDate = (date: Date) =>
      dateTimeFormatter(dateLocale).getCustomDateTime(date, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'UTC',
        timeZoneName: 'short',
      });
    return {
      getLabel: ({ policyLabelKey }: Violation) =>
        policyLabelKey
          ? translateWithNamespace(
              TranslationNamespace.NotApproved,
              // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion -- CTS returns keys from this namespace
              policyLabelKey as TTranslationKey<typeof TranslationNamespace.NotApproved>,
            )
          : translateWithNamespace(TranslationNamespace.NotApproved, 'Label.AbuseType.Other'),
      getReviewedAt: ({ createdAt }: Violation) => createdAt && formatDate(createdAt),
      formatDate,
    };
  }, [dateLocale, translateWithNamespace]);
};

export default useViolationText;
