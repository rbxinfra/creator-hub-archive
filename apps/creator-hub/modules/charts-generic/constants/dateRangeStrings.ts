import { AnalyticsDateRangeType } from '@rbx/creator-analytics/core';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const dateRangeStrings: Record<AnalyticsDateRangeType, TranslationKey> = {
  [AnalyticsDateRangeType.Last1Hour]: translationKey(
    'Label.LastOneHour',
    TranslationNamespace.Analytics,
  ),
  [AnalyticsDateRangeType.Last1Day]: translationKey(
    'Label.LastOneDay',
    TranslationNamespace.Analytics,
  ),
  [AnalyticsDateRangeType.Last3Days]: translationKey(
    'Label.LastThreeDays',
    TranslationNamespace.Analytics,
  ),
  [AnalyticsDateRangeType.Last7Days]: translationKey(
    'Label.LastSevenDays',
    TranslationNamespace.Analytics,
  ),
  [AnalyticsDateRangeType.Last28Days]: translationKey(
    'Label.LastTwentyEightDays',
    TranslationNamespace.Analytics,
  ),
  [AnalyticsDateRangeType.Last56Days]: translationKey(
    'Label.LastFiftySixDays',
    TranslationNamespace.Analytics,
  ),
  [AnalyticsDateRangeType.Last90Days]: translationKey(
    'Label.LastNinetyDays',
    TranslationNamespace.Analytics,
  ),
  [AnalyticsDateRangeType.Custom]: translationKey(
    'Label.DateCustom',
    TranslationNamespace.Analytics,
  ),
};

export default dateRangeStrings;
