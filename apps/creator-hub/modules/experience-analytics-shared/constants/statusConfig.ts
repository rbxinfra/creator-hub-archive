import type { TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { BannerConfigurationWithoutKeyAndCategory } from '@modules/charts-generic/components/StatusBanner';
import { BannerSeverity } from '@modules/charts-generic/components/StatusBanner';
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
  DiscoveryTelemetryMigration = 'DiscoveryTelemetryMigration',
}

export enum BannerCustomTarget {
  AnalyticOverviews = 'CustomTargetAnalyticOverviews',
  AllAnalytics = 'CustomTargetAllAnalyticsPages',
  AdsAnalytics = 'CustomTargetAdsAnalytics',
}

export type TBannerTarget = TRAQIV2APIMetric | BannerCustomTarget;

export const bannerConfig: Record<BannerKey, BannerConfigurationWithoutKeyAndCategory> = {
  [BannerKey.GeneralDataDelayed]: {
    // "We're experiencing analytics reporting delays."
    titleKey: translationKey('Title.GeneralBreakglassBanner', TranslationNamespace.Analytics),
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.GeneralDataIssue]: {
    // "We're investigating issues with analytics data."
    titleKey: translationKey('Title.GeneralDataIssueBanner', TranslationNamespace.Analytics),
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.MonetizationDataDelayed]: {
    // "We are experiencing monetization reporting delays."
    titleKey: translationKey('Title.MonetizationBreakglassBanner', TranslationNamespace.Analytics),
    // "Your actual payouts remain unaffected. Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.MonetizationBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.AcquisitionDataIssue]: {
    // "Plays and impressions data for friends and Other channels was impacted by a reporting error from 8/29 - 9/3."
    titleKey: translationKey(
      'Title.AcquisitionDataIssueBanner.FriendsRename',
      TranslationNamespace.Analytics,
    ),
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.MiddleEastTakedown]: {
    // English string is not published for Title.MiddleEastTakedownBanner.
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
    // "We're investigating issues with analytics data."
    titleKey: translationKey('Title.GeneralDataIssueBanner', TranslationNamespace.Analytics),
    // "The 'Game servers subscribed' chart has been removed from this page due to inaccurate data in certain circumstances. Thank you for your understanding while we work to resolve this."
    descriptionKey: translationKey(
      'Description.MessagingServiceServersConnectedIssue',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.ExperienceAlertsIssue]: {
    // "We're investigating issues with alerts."
    titleKey: translationKey('Title.ExperienceAlertsIssueBanner', TranslationNamespace.Analytics),
    // "Thanks for your patience as we work to fix this."
    descriptionKey: translationKey(
      'Description.GeneralBreakglassBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Warning,
  },
  [BannerKey.DiscoveryTelemetryMigration]: {
    titleKey: translationKey(
      'Title.DiscoveryTelemetryMigrationBanner',
      TranslationNamespace.Analytics,
    ),
    descriptionKey: translationKey(
      'Description.DiscoveryTelemetryMigrationBanner',
      TranslationNamespace.Analytics,
    ),
    severity: BannerSeverity.Info,
    primaryActionConfig: {
      text: translationKey('Action.LearnMore', TranslationNamespace.Analytics),
      link: 'https://devforum.roblox.com/t/improved-discovery-measurement-in-creator-analytics/4930122',
    },
    logKey: 'discoveryTelemetryMigration',
    dismissalKey: 'discoveryTelemetryMigration',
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
