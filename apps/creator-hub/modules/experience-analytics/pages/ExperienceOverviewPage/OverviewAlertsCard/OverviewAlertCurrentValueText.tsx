'use memo';

import type { FC } from 'react';
import { useMemo } from 'react';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { AnalyticsAlertDetail } from '@modules/experience-alerts/constants/types';
import useAnalyticsAlertCurrentValueQuery from '@modules/experience-alerts/hooks/useAnalyticsAlertCurrentValueQuery';
import { formatCurrentValueLines } from '@modules/experience-alerts/utils/analyticsAlertFormUtils';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const LOADING_PLACEHOLDER = '\u2014';

/**
 * Inline alert "current value" string for the compact Alerts card. Wraps the
 * same `useAnalyticsAlertCurrentValueQuery` + `formatCurrentValueLines` path
 * the active-alerts table uses, but joins breakdown lines with ", " so the
 * value fits on a single line inside the row's body sentence.
 */
const OverviewAlertCurrentValueText: FC<{ alert: AnalyticsAlertDetail }> = ({ alert }) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { translate } = translationDependencies;
  const { data, isDataLoading } = useAnalyticsAlertCurrentValueQuery(alert);

  const inlineValue: string = useMemo(() => {
    if (data !== null) {
      const lines = formatCurrentValueLines(
        data.response?.values,
        alert.metric,
        translationDependencies,
        alert.condition.evaluationMode,
      );
      if (lines.length > 0) {
        return lines.join(', ');
      }
    }
    if (isDataLoading) {
      return LOADING_PLACEHOLDER;
    }
    return translate(translationKey('Label.NoData', TranslationNamespace.Analytics));
  }, [
    alert.metric,
    alert.condition.evaluationMode,
    data,
    isDataLoading,
    translate,
    translationDependencies,
  ]);

  return <span>{inlineValue}</span>;
};

export default OverviewAlertCurrentValueText;
