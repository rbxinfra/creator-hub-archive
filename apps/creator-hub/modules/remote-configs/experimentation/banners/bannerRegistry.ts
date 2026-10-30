import type { ReactNode } from 'react';
import type { TWrappedUseTranslationResult } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import { ExperimentMetricToRAQIV2Metric } from '../../api/makeValidatedExperimentationAPI';
import type { ExperimentHarmMetricResult } from '../../utils/experimentProperties';
import {
  DEFAULT_EARLY_HARM_DURATION_HRS,
  DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS,
} from '../constants/earlyHarmAnalysisDefaults';
import type { BannerId } from './bannerRules';

// Values that only appear in copy or links. Rules never read them.
export type BannerContext = {
  experimentId?: string;
  isEhdResultsEnabled?: boolean;
  plannedEndTime?: Date;
  stoppedTime?: Date;
  harm?: {
    mostHarmfulMetric?: ExperimentHarmMetricResult;
    harmingMetricsCount: number;
  };
};

export type BannerCopyArgs = Pick<
  TWrappedUseTranslationResult,
  'translate' | 'translateHTML' | 'tPendingTranslation'
> & {
  context: BannerContext;
  formatDate: (date: Date | undefined) => string;
  formatPercent: (value: number) => string;
  // Wraps `linkStart`…`linkEnd` chunks in the Learn more link when the rule asks for one.
  learnMoreLink: (chunks: ReactNode) => ReactNode;
};

type BannerCopy = (args: BannerCopyArgs) => ReactNode;

// How the banner renders today. Moving the `@rbx/ui` Alert banners to Foundation `Banner` is a
// separate PR, after design signs off.
export type BannerAppearance = { component: 'alert'; variant: 'standard' | 'outlined' };

export type BannerDefinition = {
  severity: 'error' | 'warning' | 'info' | 'success';
  appearance: BannerAppearance;
  title?: BannerCopy;
  description: BannerCopy;
  learnMoreUrl?: (context: BannerContext) => string;
  // The Learn more link sits inside the description instead of next to it.
  isLearnMoreInline?: boolean;
};

export const bannerRegistry: Record<BannerId, BannerDefinition> = {
  srm: {
    severity: 'error',
    appearance: { component: 'alert', variant: 'standard' },
    title: ({ translate }) =>
      translate(
        translationKey('Title.SRMBanner', TranslationNamespace.UniverseConfigAndExperimentation),
      ),
    description: ({ translate }) =>
      translate(
        translationKey(
          'Description.SRMBanner',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    learnMoreUrl: ({ isEhdResultsEnabled }) =>
      isEhdResultsEnabled ? docs.getExperimentationSrmUrl() : docs.getExperimentationUrl(),
  },
  harmDetected: {
    severity: 'error',
    appearance: { component: 'alert', variant: 'standard' },
    title: ({ translate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.HarmDetected',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    description: ({ context, translate, tPendingTranslation, formatPercent }) => {
      const mostHarmfulMetric = context.harm?.mostHarmfulMetric;
      const harmingMetricsCount = context.harm?.harmingMetricsCount ?? 0;
      // Harm can be flagged on a metric without a lift value, so there's no metric to name.
      if (!mostHarmfulMetric) {
        return tPendingTranslation(
          'Experiment is critically harming one or more metrics. Review below.',
          'Early harm banner description when harm is detected but no harming metric has a lift value to name.',
          translationKey(
            'Description.HarmingMetrics.Generic',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      }

      return translate(
        translationKey(
          harmingMetricsCount === 1
            ? 'Description.HarmingMetrics.OneMetric'
            : 'Description.HarmingMetrics.MultipleMetrics',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        {
          metricName: translate(
            getAnalyticsMetricDisplayConfig(
              ExperimentMetricToRAQIV2Metric[mostHarmfulMetric.metric],
            ).localizedName,
          ),
          liftPercentage: formatPercent(mostHarmfulMetric.lift),
          numAdditionalMetrics: String(harmingMetricsCount - 1),
          metricNoun: translate(
            translationKey(
              // We highlight the most harmful metric; the noun is for the n-1 remaining metrics.
              harmingMetricsCount > 2 ? 'Noun.Metric.Plural' : 'Noun.Metric.Singular',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          ),
        },
      );
    },
  },
  earlyMonitoring: {
    severity: 'info',
    appearance: { component: 'alert', variant: 'outlined' },
    title: ({ translate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.EarlyHarm',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    description: ({ translate }) =>
      translate(
        translationKey(
          'Description.ExperimentSignificanceNotificationArea.EarlyHarm',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        {
          updateFrequencyMins: String(DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS),
          durationHrs: String(DEFAULT_EARLY_HARM_DURATION_HRS),
        },
      ),
  },
  ehdInsufficientSample: {
    severity: 'warning',
    appearance: { component: 'alert', variant: 'outlined' },
    description: ({ translateHTML, learnMoreLink }) =>
      translateHTML(
        translationKey(
          'Description.EarlyHarmBanner.InsufficientSampleSize',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        [{ opening: 'linkStart', closing: 'linkEnd', content: learnMoreLink }],
      ),
    learnMoreUrl: () => docs.getExperimentationEarlyHarmThresholdsUrl(),
    isLearnMoreInline: true,
  },
  cancelled: {
    severity: 'info',
    appearance: { component: 'alert', variant: 'outlined' },
    title: ({ context, translate, formatDate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.Cancelled',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { time: formatDate(context.stoppedTime) },
      ),
    description: ({ translate }) =>
      translate(
        translationKey(
          'Description.ExperimentSignificanceNotificationArea.Cancelled',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
  },
  stopped: {
    severity: 'info',
    appearance: { component: 'alert', variant: 'outlined' },
    title: ({ context, translate, formatDate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.Completed',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { time: formatDate(context.stoppedTime) },
      ),
    description: ({ translate }) =>
      translate(
        translationKey(
          'Description.ExperimentSignificanceNotificationArea.Completed',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
  },
  significant: {
    severity: 'success',
    appearance: { component: 'alert', variant: 'outlined' },
    title: ({ translate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.Significant',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    description: ({ translate }) =>
      translate(
        translationKey(
          'Description.ExperimentSignificanceNotificationArea.Significant',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
  },
  noSignificance: {
    severity: 'warning',
    appearance: { component: 'alert', variant: 'outlined' },
    title: ({ translate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.DurationMetNoStats',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    description: ({ translate }) =>
      translate(
        translationKey(
          'Description.ExperimentSignificanceNotificationArea.DurationMetNoStats',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
  },
  significantSoFar: {
    severity: 'info',
    appearance: { component: 'alert', variant: 'outlined' },
    title: ({ translate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.NotMetStatsSig',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    description: ({ context, translate, formatDate }) =>
      translate(
        translationKey(
          'Description.ExperimentSignificanceNotificationArea.NotMetSig',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { date: formatDate(context.plannedEndTime) },
      ),
  },
  notSignificantYet: {
    severity: 'info',
    appearance: { component: 'alert', variant: 'outlined' },
    title: ({ translate }) =>
      translate(
        translationKey(
          'Title.ExperimentSignificanceNotificationArea.NotMetNoStats',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    description: ({ context, translate, formatDate }) =>
      translate(
        translationKey(
          'Description.ExperimentSigNotificationArea.NotMetNoStats',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { date: formatDate(context.plannedEndTime) },
      ),
  },
};
