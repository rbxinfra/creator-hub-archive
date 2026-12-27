import { useMemo, useState } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { Locale, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import useLocale from '@modules/charts-generic/context/useLocale';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ExperimentMetricToRAQIV2Metric } from '../../api/makeValidatedExperimentationAPI';
import type { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import type { ValidExperimentVariantsResults } from '../../api/validExperimentationTypes';
import {
  getExperimentHarmSummary,
  isExperimentHarmDetected,
} from '../../utils/experimentProperties';
import {
  DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS,
  EARLY_HARM_WINDOW_HRS,
} from '../constants/earlyHarmAnalysisDefaults';

const useSeeEarlyHarmMetricsLabel = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return tPendingTranslation(
    'See early harm metrics',
    'Link in an experiment alert that opens the Early harm detection tab at its metrics table.',
    translationKey(
      'Action.SeeEarlyHarmMetrics',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );
};

type EarlyHarmDetectedAlertProps = {
  experimentName: string;
  experimentVariantsResults?: ValidExperimentVariantsResults;
  onSeeEarlyHarmMetrics: () => void;
};

/**
 * Shown above the experiment details tabs while early harm results flag harm. Names each harmed
 * metric with its largest drop across variants, most harmed first.
 */
export const EarlyHarmDetectedAlert = ({
  experimentName,
  experimentVariantsResults,
  onSeeEarlyHarmMetrics,
}: EarlyHarmDetectedAlertProps) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const seeMetricsLabel = useSeeEarlyHarmMetricsLabel();

  const harmedMetrics = useMemo(() => {
    const largestLiftByMetric = new Map<ExperimentMetric, number>();
    getExperimentHarmSummary(experimentVariantsResults).harmMetricResults.forEach(
      ({ metric, lift }) => {
        const current = largestLiftByMetric.get(metric);
        if (current === undefined || Math.abs(lift) > Math.abs(current)) {
          largestLiftByMetric.set(metric, lift);
        }
      },
    );
    return Array.from(largestLiftByMetric.entries()).sort(
      ([, a], [, b]) => Math.abs(b) - Math.abs(a),
    );
  }, [experimentVariantsResults]);

  if (!isExperimentHarmDetected(experimentVariantsResults)) {
    return null;
  }

  // `zh-CJV` isn't a valid BCP 47 tag, so `Intl` constructors throw a RangeError for it.
  const intlLocale = locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : locale;
  const metricList = new Intl.ListFormat(intlLocale, { style: 'long', type: 'conjunction' }).format(
    harmedMetrics.map(([metric, lift]) => {
      const metricName = translate(
        getAnalyticsMetricDisplayConfig(ExperimentMetricToRAQIV2Metric[metric]).localizedName,
      );
      const liftPercentage = formatNumberWithSpec(
        lift,
        {
          abbreviate: false,
          numberFormatOptions: {
            style: 'percent',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          },
        },
        { locale, translate },
      );
      return tPendingTranslation(
        '{metricName} ({liftPercentage})',
        'One harmed metric in the early harm alert. {metricName} is the metric name and {liftPercentage} its drop, such as -25.32%.',
        translationKey(
          'Label.EarlyHarmAlert.HarmedMetric',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { metricName, liftPercentage },
      );
    }),
  );

  // Harm can be flagged on a metric without a lift value, so there may be no metric to name.
  const message =
    harmedMetrics.length > 0
      ? tPendingTranslation(
          "Harm detected: '{experimentName}' is critically harming {metrics}.",
          'Alert above the experiment details tabs when early harm detection finds harm. {experimentName} is the experiment name. {metrics} lists the harmed metrics with their drops, such as "Playtime (cumulative) (-25.32%) and ARPU (cumulative) (-18.32%)".',
          translationKey(
            'Description.EarlyHarmAlert.HarmDetected',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          { experimentName, metrics: metricList },
        )
      : tPendingTranslation(
          "Harm detected: '{experimentName}' is critically harming one or more metrics.",
          'Alert above the experiment details tabs when early harm detection finds harm but no harmed metric has a drop to name. {experimentName} is the experiment name.',
          translationKey(
            'Description.EarlyHarmAlert.HarmDetectedGeneric',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          { experimentName },
        );

  return (
    <Alert
      className='width-full'
      variant='Feedback'
      severity='Error'
      hasCloseAffordance={false}
      primaryActionLabel={seeMetricsLabel}
      onPrimaryAction={onSeeEarlyHarmMetrics}>
      {message}
    </Alert>
  );
};

type EarlyHarmActiveAlertProps = {
  onSeeEarlyHarmMetrics: () => void;
};

/** Shown on the Results tab during the early harm window, pointing to the near-real-time results. */
export const EarlyHarmActiveAlert = ({ onSeeEarlyHarmMetrics }: EarlyHarmActiveAlertProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const seeMetricsLabel = useSeeEarlyHarmMetricsLabel();
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) {
    return null;
  }

  return (
    <Alert
      className='width-full'
      variant='Feedback'
      severity='Info'
      primaryActionLabel={seeMetricsLabel}
      onPrimaryAction={onSeeEarlyHarmMetrics}
      onDismiss={() => setIsDismissed(true)}>
      {tPendingTranslation(
        'Early harm detection active: For the first {durationHrs} hours, please check for {updateFrequencyMins} minutely results.',
        'Dismissible alert on the experiment Results tab during the early harm window. {durationHrs} is the window length in hours (72). {updateFrequencyMins} is how often early harm metrics update (5).',
        translationKey(
          'Description.EarlyHarmAlert.Active',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        {
          durationHrs: String(EARLY_HARM_WINDOW_HRS),
          updateFrequencyMins: String(DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS),
        },
      )}
    </Alert>
  );
};
