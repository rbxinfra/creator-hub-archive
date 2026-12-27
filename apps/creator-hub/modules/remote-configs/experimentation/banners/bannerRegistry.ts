import type { ReactNode } from 'react';
import type { TBannerDensity, TIconProps } from '@rbx/foundation-ui';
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
import getConfigSetupDocsUrl from '../utils/getConfigSetupDocsUrl';
import type { BannerId } from './bannerRules';

// Values that only appear in copy or links. Rules never read them.
export type BannerContext = {
  experimentId?: string;
  isEhdResultsEnabled?: boolean;
  // Switches the "not significant yet" banner (A1) to its new copy.
  isExperimentSignificanceCaasEnabled?: boolean;
  plannedEndTime?: Date;
  stoppedTime?: Date;
  harm?: {
    mostHarmfulMetric?: ExperimentHarmMetricResult;
    harmingMetricsCount: number;
  };
  daysRunning?: number;
  // Set on the Configs page, where the enrollment banners name the experiment.
  experimentName?: string;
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
export type BannerAppearance =
  | { component: 'alert'; variant: 'standard' | 'outlined' }
  | { component: 'contextBanner'; icon: TIconProps['name'] }
  | { component: 'banner'; icon: TIconProps['name']; density?: TBannerDensity };

export type BannerDefinition = {
  severity: 'error' | 'warning' | 'info' | 'success';
  appearance: BannerAppearance;
  title?: BannerCopy;
  description?: BannerCopy;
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
  noPlayers: {
    severity: 'warning',
    appearance: { component: 'banner', icon: 'icon-regular-triangle-exclamation' },
    title: ({ context, tPendingTranslation }) =>
      context.experimentName
        ? tPendingTranslation(
            'No players enrolled in {experimentName}',
            'Title of the configs page warning naming an experiment that has run for 48 hours with no enrollment.',
            translationKey(
              'Title.ExperimentNoEnrollmentWithName',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
            { experimentName: context.experimentName },
          )
        : tPendingTranslation(
            'No players enrolled',
            'Title of the warning after an experiment runs for 48 hours with no enrollment.',
            translationKey(
              'Title.ExperimentNoEnrollment',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          ),
    description: ({ context, tPendingTranslation }) =>
      tPendingTranslation(
        "This experiment has run for {days} days with no players enrolled. This usually means your experience isn't reading the config. Check that your code reads it and that the parameter names match.",
        'Persistent no-enrollment warning shown after at least 48 hours. {days} is the number of days the experiment has run.',
        translationKey(
          'Description.ExperimentNoEnrollment',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { days: String(context.daysRunning ?? 0) },
      ),
    learnMoreUrl: getConfigSetupDocsUrl,
  },
  fewPlayers: {
    severity: 'warning',
    appearance: { component: 'banner', icon: 'icon-regular-triangle-exclamation' },
    title: ({ context, tPendingTranslation }) =>
      context.experimentName
        ? tPendingTranslation(
            'Too few players enrolled in {experimentName}',
            'Title of the configs page warning naming an experiment where a variant has at most one enrolled player after 48 hours.',
            translationKey(
              'Title.ExperimentLowEnrollmentWithName',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
            { experimentName: context.experimentName },
          )
        : tPendingTranslation(
            'Too few players enrolled',
            'Title of the warning when a variant has at most one enrolled player after 48 hours.',
            translationKey(
              'Title.ExperimentLowEnrollment',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          ),
    description: ({ tPendingTranslation }) =>
      tPendingTranslation(
        'Your config is being read, but one or more variants has too few players to show results. Check your variant split and targeting.',
        'Persistent low-enrollment warning shown when a variant has at most one player after 48 hours.',
        translationKey(
          'Description.ExperimentLowEnrollment',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    learnMoreUrl: getConfigSetupDocsUrl,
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
    title: ({ context, translate, tPendingTranslation }) =>
      context.isExperimentSignificanceCaasEnabled
        ? tPendingTranslation(
            'Results are not statistically significant',
            'Title of the experiment results banner while the experiment is running, has not reached its planned end date, and no goal or learning metric is statistically significant.',
            translationKey(
              'Title.ExperimentBanner.NotSignificantYet',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )
        : translate(
            translationKey(
              'Title.ExperimentSignificanceNotificationArea.NotMetNoStats',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          ),
    description: ({ context, translate, tPendingTranslation, formatDate }) =>
      context.isExperimentSignificanceCaasEnabled
        ? tPendingTranslation(
            'Continue the experiment to its planned end date before picking a winner.',
            'Description of the experiment results banner while the experiment is running, has not reached its planned end date, and no goal or learning metric is statistically significant.',
            translationKey(
              'Description.ExperimentBanner.NotSignificantYet',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )
        : translate(
            translationKey(
              'Description.ExperimentSigNotificationArea.NotMetNoStats',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
            { date: formatDate(context.plannedEndTime) },
          ),
  },
  configNotRead: {
    severity: 'warning',
    appearance: {
      component: 'contextBanner',
      icon: 'icon-regular-triangle-exclamation',
    },
    title: ({ tPendingTranslation }) =>
      tPendingTranslation(
        "We haven't seen your experience read this config yet. Players only enroll when your code reads the config and assigns a variant. Check the config in your code before you start.",
        'Non-blocking warning below the selected config key when the config has never been read or was last read at least 48 hours ago.',
        translationKey(
          'Message.ExperimentCreation.ConfigNotRead',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
  },
};
