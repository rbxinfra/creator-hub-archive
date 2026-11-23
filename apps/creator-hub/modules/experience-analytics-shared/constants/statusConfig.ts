import type { RAQIV2Metric, TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type {
  BannerConfigurationWithoutKeyAndCategory,
  BannerTitle,
} from '@modules/charts-generic/components/StatusBanner';
import { BannerSeverity } from '@modules/charts-generic/components/StatusBanner';
import type { AnalyticsBenchmarkQuery } from '@modules/clients/analytics';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

// Banners
export enum BannerKey {
  GeneralDataDelayed = 'GeneralDataDelayed',
  MonetizationDataDelayed = 'MonetizationDataDelayed',
  GeneralDataIssue = 'GeneralDataIssue',
  AcquisitionDataIssue = 'AcquisitionDataIssue',
  MiddleEastTakedown = 'MiddleEastTakedown',
  MessagingServiceServersConnectedIssue = 'MessagingServiceServersConnectedIssue',
  ExperienceAlertsIssue = 'ExperienceAlertsIssue',
  BenchmarksDelayed = 'BenchmarksDelayed',
}

export enum BannerCustomTarget {
  AnalyticOverviews = 'CustomTargetAnalyticOverviews',
  AllAnalytics = 'CustomTargetAllAnalyticsPages',
  AdsAnalytics = 'CustomTargetAdsAnalytics',
}

/**
 * Target matched while a chart requests the benchmark comparison for `metric`, as opposed to the
 * metric's own data. The status config service expands `benchmarkSources` into these targets.
 */
export type TBenchmarkBannerTarget =
  `Benchmark:${RAQIV2Metric | AnalyticsBenchmarkQuery['metric']}`;

export const toBenchmarkBannerTarget = (
  metric: RAQIV2Metric | AnalyticsBenchmarkQuery['metric'],
): TBenchmarkBannerTarget => `Benchmark:${metric}`;

export type TBannerTarget = TRAQIV2APIMetric | BannerCustomTarget | TBenchmarkBannerTarget;

// Banner titles. Each `tPendingTranslation` call lives in its own function with literal arguments,
// which is what the translation scanner reads. Banners that share a title reuse the function, so
// their call sites can't drift apart.
export const generalDataDelayedTitle: BannerTitle = (tPendingTranslation) =>
  tPendingTranslation(
    "We're experiencing analytics reporting delays.",
    'Title for the general breakglass warning banner',
    translationKey('Title.GeneralBreakglassBanner', TranslationNamespace.Analytics),
  );

export const generalDataIssueTitle: BannerTitle = (tPendingTranslation) =>
  tPendingTranslation(
    "We're investigating issues with analytics data.",
    'title of a data issue banner',
    translationKey('Title.GeneralDataIssueBanner', TranslationNamespace.Analytics),
  );

export const monetizationDataDelayedTitle: BannerTitle = (tPendingTranslation) =>
  tPendingTranslation(
    'We are experiencing monetization reporting delays.',
    'Title for the monetization breakglass warning banner',
    translationKey('Title.MonetizationBreakglassBanner', TranslationNamespace.Analytics),
  );

const acquisitionDataIssueTitle: BannerTitle = (tPendingTranslation) =>
  tPendingTranslation(
    'Plays and impressions data for friends and Other channels was impacted by a reporting error from 8/29 - 9/3.',
    'Temporary Acquisition data issue banner.',
    translationKey(
      'Title.AcquisitionDataIssueBanner.FriendsRename',
      TranslationNamespace.Analytics,
    ),
  );

// Not published yet, so show the English until it is.
const benchmarksDelayedTitle: BannerTitle = (tPendingTranslation) =>
  tPendingTranslation(
    'Benchmarks are delayed.',
    'Analytics banner title shown when benchmark comparisons are late but the experience data is current',
    translationKey('Title.BenchmarksDelayedBanner', TranslationNamespace.Analytics),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );

const experienceAlertsIssueTitle: BannerTitle = (tPendingTranslation) =>
  tPendingTranslation(
    "We're investigating issues with alerts.",
    'message show to creator when we experience down time of alert system',
    translationKey('Title.ExperienceAlertsIssueBanner', TranslationNamespace.Analytics),
  );

export const bannerConfig: Record<BannerKey, BannerConfigurationWithoutKeyAndCategory> = {
  [BannerKey.GeneralDataDelayed]: {
    titleKey: generalDataDelayedTitle,
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.GeneralDataIssue]: {
    titleKey: generalDataIssueTitle,
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.MonetizationDataDelayed]: {
    titleKey: monetizationDataDelayedTitle,
    // "Your actual payouts remain unaffected. Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.MonetizationBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.AcquisitionDataIssue]: {
    titleKey: acquisitionDataIssueTitle,
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.MiddleEastTakedown]: {
    // Still a plain key: its English string is not published for Title.MiddleEastTakedownBanner.
    titleKey: translationKey('Title.MiddleEastTakedownBanner', TranslationNamespace.Analytics),
    // English string is not published for Description.MiddleEastTakedownBanner.
    descriptionKey: translationKey(
      'Description.MiddleEastTakedownBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Info,
    primaryActionConfig: {
      // English string is not published for Action.ViewDetails in CreatorDashboard.Analytics.
      text: translationKey('Action.ViewDetails', TranslationNamespace.Analytics),
      link: '',
    },
    logKey: 'middleEastTakedown',
    dismissalKey: 'middleEastTakedown',
  },
  [BannerKey.MessagingServiceServersConnectedIssue]: {
    titleKey: generalDataIssueTitle,
    // "The 'Game servers subscribed' chart has been removed from this page due to inaccurate data in certain circumstances. Thank you for your understanding while we work to resolve this."
    descriptionKey: translationKey(
      'Description.MessagingServiceServersConnectedIssue',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.BenchmarksDelayed]: {
    titleKey: benchmarksDelayedTitle,
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.ExperienceAlertsIssue]: {
    titleKey: experienceAlertsIssueTitle,
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
};

// Annotations
export enum AnnotationKey {
  GenericDataIssue = 'GenericDataIssue',
  QPlays202512 = 'QPlays202512',
  AgeCheck20260107 = 'AgeCheck20260107',
  AgeCheck20260415 = 'AgeCheck20260415',
  AgeGroupUpdate20251020 = 'AgeGroupUpdate20251020',
  AgeGroupUpdate20260116 = 'AgeGroupUpdate20260116',
  ErrorReportClean20260810 = 'ErrorReportClean20260810',
  OOMBotTrafficExcluded20260824 = 'OOMBotTrafficExcluded20260824',
  DiscoveryTelemetryMigration20261012 = 'DiscoveryTelemetryMigration20261012',
  WebPlatformAdded20261118 = 'WebPlatformAdded20261118',
}

export const annotationConfig: Record<
  AnnotationKey,
  {
    translationKey: TranslationKey;
    links: string[];
  }
> = {
  [AnnotationKey.GenericDataIssue]: {
    // "Data may be inaccurate around this time."
    translationKey: translationKey(
      'Label.Annotation.GenericDataIssue',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
  [AnnotationKey.QPlays202512]: {
    // "Update to key signals. {linkStart}Learn More{linkEnd}"
    translationKey: translationKey(
      'Label.Annotation.MetricChange.QPlays202512',
      TranslationNamespace.Analytics,
    ),
    links: [
      'https://devforum.roblox.com/t/boost-your-discovery-with-the-improved-recommended-for-you-algorithm-and-analytics-for-creators/3587441/1',
    ],
  },
  [AnnotationKey.AgeCheck20260107]: {
    // "Age demographics now reflect age checked users only"
    translationKey: translationKey(
      'Label.Annotation.MetricChange.AgeCheck20260107',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
  [AnnotationKey.AgeCheck20260415]: {
    // "Age demographics now reflect age checked users only"
    translationKey: translationKey(
      // using the same label as AgeCheck20260107
      'Label.Annotation.MetricChange.AgeCheck20260107',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
  [AnnotationKey.AgeGroupUpdate20251020]: {
    // "Age groups are updated."
    translationKey: translationKey(
      'Label.Annotation.MetricChange.AgeGroupUpdate20251020',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
  [AnnotationKey.AgeGroupUpdate20260116]: {
    // "Age groups are updated."
    translationKey: translationKey(
      // using the same label as AgeGroupUpdate20251020
      'Label.Annotation.MetricChange.AgeGroupUpdate20251020',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
  [AnnotationKey.ErrorReportClean20260810]: {
    // "Errors and warnings from Roblox-owned scripts were removed from your reports."
    translationKey: translationKey(
      'Label.Annotation.MetricChange.ErrorReportClean20260810',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
  [AnnotationKey.OOMBotTrafficExcluded20260824]: {
    // "Bot traffic excluded from this time forward."
    translationKey: translationKey(
      'Label.Annotation.MetricChange.BotTrafficExcluded',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
  [AnnotationKey.DiscoveryTelemetryMigration20261012]: {
    translationKey: translationKey(
      'Label.Annotation.MetricChange.DiscoveryTelemetry20261012',
      TranslationNamespace.Analytics,
    ),
    links: [
      'https://devforum.roblox.com/t/improved-discovery-measurement-in-creator-analytics/4930122',
    ],
  },
  [AnnotationKey.WebPlatformAdded20261118]: {
    // "Web is now reported as a separate platform."
    translationKey: translationKey(
      'Label.Annotation.MetricChange.WebPlatformAdded',
      TranslationNamespace.Analytics,
    ),
    links: [],
  },
};

// Chart warnings
export enum ChartWarningKey {
  GeneralDataIssueWarning = 'GeneralDataIssueWarning',
}

export type TChartWarningConfig = { descriptionKey: TranslationKey };
export const chartWarningConfig: Record<ChartWarningKey, TChartWarningConfig> = {
  [ChartWarningKey.GeneralDataIssueWarning]: {
    // "We're investigating issues with analytics data."
    descriptionKey: translationKey('Title.GeneralDataIssueBanner', TranslationNamespace.Analytics),
  },
};
