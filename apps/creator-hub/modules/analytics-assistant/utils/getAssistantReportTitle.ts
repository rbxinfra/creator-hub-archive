import type { Locale } from '@rbx/intl';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatDateRange } from '@modules/charts-generic/charts/formatters/timeFormatters';
import type {
  SummaryReport7DaysCardSpec,
  SummaryReportCardSpec,
} from '@modules/experience-analytics-shared/types/insights';
import { InsightTypeV2 } from '@modules/experience-analytics-shared/types/insights';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import AssistantSummaryDisplayConfigs from '../constants/AssistantSummaryDisplayConfigs';

const getAssistantReportTitle = (
  spec: SummaryReportCardSpec | SummaryReport7DaysCardSpec,
  locale: Locale,
  translate: TranslationKeyToFormattedText,
): string => {
  const dateRange = formatDateRange(locale, spec.startDate, spec.endDate, 'UTC', true, true);
  const formatter = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero',
  });
  const formatChange = (value: number | undefined) =>
    value !== undefined && Number.isFinite(value) ? formatter.format(value) : undefined;
  const revenueChange = formatChange(spec.revenuePercentChange);
  const dauChange = formatChange(spec.dauPercentChange);

  if (revenueChange !== undefined && dauChange !== undefined) {
    if (spec.type === InsightTypeV2.SummaryReport) {
      return translate(
        translationKey(
          'Label.Assistant.MonthlyReportRevenueAndDau',
          TranslationNamespace.AnalyticsAssistant,
        ),
        { dateRange, revenueChange, dauChange },
      );
    }
    return translate(
      translationKey(
        'Label.Assistant.WeeklyReportRevenueAndDau',
        TranslationNamespace.AnalyticsAssistant,
      ),
      { dateRange, revenueChange, dauChange },
    );
  }
  if (revenueChange !== undefined) {
    if (spec.type === InsightTypeV2.SummaryReport) {
      return translate(
        translationKey(
          'Label.Assistant.MonthlyReportRevenue',
          TranslationNamespace.AnalyticsAssistant,
        ),
        { dateRange, revenueChange },
      );
    }
    return translate(
      translationKey(
        'Label.Assistant.WeeklyReportRevenue',
        TranslationNamespace.AnalyticsAssistant,
      ),
      { dateRange, revenueChange },
    );
  }
  if (dauChange !== undefined) {
    if (spec.type === InsightTypeV2.SummaryReport) {
      return translate(
        translationKey('Label.Assistant.MonthlyReportDau', TranslationNamespace.AnalyticsAssistant),
        { dateRange, dauChange },
      );
    }
    return translate(
      translationKey('Label.Assistant.WeeklyReportDau', TranslationNamespace.AnalyticsAssistant),
      { dateRange, dauChange },
    );
  }
  const { insight, summary } = AssistantSummaryDisplayConfigs[spec.type];
  return translate(insight?.titleKey ?? summary.titleKey, { dateRange });
};

export default getAssistantReportTitle;
