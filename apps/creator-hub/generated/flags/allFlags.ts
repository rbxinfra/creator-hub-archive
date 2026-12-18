import type { TFlagItem } from '@rbx/flags/overrides';
import * as advertiserPublisherExperienceFlags from './advertiserPublisherExperience';
import * as antiCheatFlags from './antiCheat';
import * as avatarMarketplaceFlags from './avatarMarketplace';
import * as collaborativeToolsFlags from './collaborativeTools';
import * as communitiesFlags from './communities';
import * as contentAccessAndInventoryFlags from './contentAccessAndInventory';
import * as contentLicensingFlags from './contentLicensing';
import * as contentPublishingFlags from './contentPublishing';
import * as contentSuitabilityFlags from './contentSuitability';
import * as creatorAnalyticsFlags from './creatorAnalytics';
import * as creatorBusinessFlags from './creatorBusiness';
import * as creatorComputeFlags from './creatorCompute';
import * as creatorCreationsFlags from './creatorCreations';
import * as creatorGameopsFlags from './creatorGameops';
import * as creatorPlatformFlags from './creatorPlatform';
import * as creatorRoadmapFlags from './creatorRoadmap';
import * as creatorServicesInsightsFlags from './creatorServicesInsights';
import * as devexFlags from './devex';
import * as engineNetworkingFlags from './engineNetworking';
import * as extendedServicesFlags from './extendedServices';
import * as financialPlatformFlags from './financialPlatform';
import * as gameDiscoveryServingFlags from './gameDiscoveryServing';
import * as gameEngineGeometryFlags from './gameEngineGeometry';
import * as gameEngineStreamingFlags from './gameEngineStreaming';
import * as groupsFlags from './groups';
import * as immersiveAdsFlags from './immersiveAds';
import * as leaderboardsFlags from './leaderboards';
import * as localizationFlags from './localization';
import * as matchmakingFlags from './matchmaking';
import * as monetizationFlags from './monetization';
import * as openCloudFlags from './openCloud';
import * as payoutsFlags from './payouts';
import * as presetChatFlags from './presetChat';
import * as talentHubFlags from './talentHub';

export const generatedFlags = [
    {
      flag: advertiserPublisherExperienceFlags.adsActivityAnnotationsEnabled,
      metadata: {
        namespace: 'advertiser-publisher-experience',
        name: 'adsActivityAnnotationsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: antiCheatFlags.enhancedAntiCheatAccess,
      metadata: {
        namespace: 'anti-cheat',
        name: 'enhancedAntiCheatAccess',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.enableCreatorShowcases,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'enableCreatorShowcases',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.enableAvatarCreationTokenCategories,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'enableAvatarCreationTokenCategories',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.enableBulkMakeupTokenCreation,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'enableBulkMakeupTokenCreation',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.isAutoPublishPreferencesEnabled,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'isAutoPublishPreferencesEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.showTaxonomyOnAvatarItemAnalyticsTab,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'showTaxonomyOnAvatarItemAnalyticsTab',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.enableCoreContentGatedBanner,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'enableCoreContentGatedBanner',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.enableTaxonomyAnnouncementBanner,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'enableTaxonomyAnnouncementBanner',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.enableAvatarAnalyticsCreatedTimeSort,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'enableAvatarAnalyticsCreatedTimeSort',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: avatarMarketplaceFlags.isAvatarBackgroundPreviewEnabled,
      metadata: {
        namespace: 'avatar-marketplace',
        name: 'isAvatarBackgroundPreviewEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: collaborativeToolsFlags.enableEnvironments,
      metadata: {
        namespace: 'collaborative-tools',
        name: 'enableEnvironments',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: communitiesFlags.creatorAnalytics,
      metadata: {
        namespace: 'communities',
        name: 'CreatorAnalytics',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'group',
      },
    },
    {
      flag: contentAccessAndInventoryFlags.isAssetDraftStatusEnrollmentEnabled,
      metadata: {
        namespace: 'content-access-and-inventory',
        name: 'isAssetDraftStatusEnrollmentEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentAccessAndInventoryFlags.isAssetPrivacyOptOutSurveyEnabled,
      metadata: {
        namespace: 'content-access-and-inventory',
        name: 'isAssetPrivacyOptOutSurveyEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentAccessAndInventoryFlags.isAssetAccessRequestsEnabled,
      metadata: {
        namespace: 'content-access-and-inventory',
        name: 'isAssetAccessRequestsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentAccessAndInventoryFlags.isModelCustomThumbnailUploadEnabled,
      metadata: {
        namespace: 'content-access-and-inventory',
        name: 'isModelCustomThumbnailUploadEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentAccessAndInventoryFlags.isAssetDependenciesViewerEnabled,
      metadata: {
        namespace: 'content-access-and-inventory',
        name: 'isAssetDependenciesViewerEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentAccessAndInventoryFlags.isCreatorStoreVideoMultipartUploadEnabled,
      metadata: {
        namespace: 'content-access-and-inventory',
        name: 'isCreatorStoreVideoMultipartUploadEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentAccessAndInventoryFlags.isPublishBeforeExposeEnabled,
      metadata: {
        namespace: 'content-access-and-inventory',
        name: 'isPublishBeforeExposeEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.enableIpFamilyInventoryTab,
      metadata: {
        namespace: 'content-licensing',
        name: 'enableIpFamilyInventoryTab',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isUnifiedMatchesEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isUnifiedMatchesEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isExperiencePreviewEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isExperiencePreviewEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: contentLicensingFlags.enableIpPlatformLicenseRecommendations,
      metadata: {
        namespace: 'content-licensing',
        name: 'enableIpPlatformLicenseRecommendations',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isImageAttachmentEnabledInLicenseApplication,
      metadata: {
        namespace: 'content-licensing',
        name: 'isImageAttachmentEnabledInLicenseApplication',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isShowcaseExperiencesEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isShowcaseExperiencesEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isIgnoreMatchEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isIgnoreMatchEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.maxCollectibleItemDetailsRequestCount,
      metadata: {
        namespace: 'content-licensing',
        name: 'maxCollectibleItemDetailsRequestCount',
        defaultValue: 30,
        valueType: 'number',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isBadgeOnlyAgreementsEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isBadgeOnlyAgreementsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isIphEarningsTotalAcrossLicenseTypesEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isIphEarningsTotalAcrossLicenseTypesEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isExperienceOverviewEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isExperienceOverviewEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isCreatorAcceptLicenseOfferEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isCreatorAcceptLicenseOfferEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.isCreatorVerifiedBadgeEnabled,
      metadata: {
        namespace: 'content-licensing',
        name: 'isCreatorVerifiedBadgeEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.enableIpHolderContentApprovals,
      metadata: {
        namespace: 'content-licensing',
        name: 'enableIpHolderContentApprovals',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.enableConfigurableContentApproval,
      metadata: {
        namespace: 'content-licensing',
        name: 'enableConfigurableContentApproval',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.enableV2LicenseCreation,
      metadata: {
        namespace: 'content-licensing',
        name: 'enableV2LicenseCreation',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentLicensingFlags.enableMultipleLicenseOptionsCreation,
      metadata: {
        namespace: 'content-licensing',
        name: 'enableMultipleLicenseOptionsCreation',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentPublishingFlags.isPromotionalTextEnabled,
      metadata: {
        namespace: 'content-publishing',
        name: 'isPromotionalTextEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentPublishingFlags.isExperienceNameCharacterValidationEnabled,
      metadata: {
        namespace: 'content-publishing',
        name: 'isExperienceNameCharacterValidationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentSuitabilityFlags.questionnaireV2Allowlist,
      metadata: {
        namespace: 'content-suitability',
        name: 'questionnaireV2Allowlist',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentSuitabilityFlags.questionnaireV2Q1Release,
      metadata: {
        namespace: 'content-suitability',
        name: 'questionnaireV2Q1Release',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentSuitabilityFlags.enableProposedIarcQuestionnaire,
      metadata: {
        namespace: 'content-suitability',
        name: 'enableProposedIarcQuestionnaire',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentSuitabilityFlags.enableStudioQuestionnaireV2,
      metadata: {
        namespace: 'content-suitability',
        name: 'enableStudioQuestionnaireV2',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: contentSuitabilityFlags.buildPreFillRating,
      metadata: {
        namespace: 'content-suitability',
        name: 'buildPreFillRating',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.ownershipWatermarkV4Enabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'ownershipWatermarkV4Enabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsEngagementSduiEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsEngagementSduiEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.analyticsChartLoadEventstreamEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'analyticsChartLoadEventstreamEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isLimitedAnalyticsAdminMonitoringNavigationEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isLimitedAnalyticsAdminMonitoringNavigationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.visibleAssetIdInPersonalizationEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'visibleAssetIdInPersonalizationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentationTemplatesEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentationTemplatesEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isCustomMetricsBackendEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isCustomMetricsBackendEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isCustomMetricMdeEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isCustomMetricMdeEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentTargetingEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentTargetingEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isTargetingConfigsEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isTargetingConfigsEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentNullControlValueEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentNullControlValueEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentRolloutEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentRolloutEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isGeneralBreakGlassBannerEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'IsGeneralBreakGlassBannerEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isMonetizationBreakGlassBannerEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'IsMonetizationBreakGlassBannerEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isPlayerFeedbackExampleCommentsEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isPlayerFeedbackExampleCommentsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsAssistantSummaryReportChatEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsAssistantSummaryReportChatEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsAssistantChatHistoryEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsAssistantChatHistoryEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsAssistantChatEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsAssistantChatEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsAssistantStreamSilenceRecoveryEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsAssistantStreamSilenceRecoveryEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsAssistantIssueBannerEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsAssistantIssueBannerEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.showCreatorRewardsReportingDisclaimer,
      metadata: {
        namespace: 'creator-analytics',
        name: 'showCreatorRewardsReportingDisclaimer',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isRotraceMetricEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isRotraceMetricEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isTelemetryMigrationEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isTelemetryMigrationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.showVideoServiceDashboard,
      metadata: {
        namespace: 'creator-analytics',
        name: 'showVideoServiceDashboard',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isTreemapColorBySiblingProportionEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isTreemapColorBySiblingProportionEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAssistantChartOverflowMenuEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAssistantChartOverflowMenuEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsMetricAwareYAxisFormatterEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsMetricAwareYAxisFormatterEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isCustomDashboardsLocalStorageEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isCustomDashboardsLocalStorageEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isJourneyEventsEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isJourneyEventsEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isClientSessionsEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isClientSessionsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isEhdResultsEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isEhdResultsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isEhdResultsAlwaysFetched,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isEhdResultsAlwaysFetched',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isEhdTabEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isEhdTabEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isMetricVariantChartStateEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isMetricVariantChartStateEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentSegmentationEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentSegmentationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.deferAnalyticsDataUntilVisible,
      metadata: {
        namespace: 'creator-analytics',
        name: 'deferAnalyticsDataUntilVisible',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentSampleSizeEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentSampleSizeEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentMetricsV2Enabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentMetricsV2Enabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentLiftChartEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentLiftChartEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isExperimentSignificanceCaasEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isExperimentSignificanceCaasEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isClientSessionDetailsV2Enabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isClientSessionDetailsV2Enabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isObservabilityDataCapturesEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isObservabilityDataCapturesEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorAnalyticsFlags.isRaqiv2RequestQueryEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isRaqiv2RequestQueryEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsDomainQueryMigrationEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsDomainQueryMigrationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorAnalyticsFlags.isAnalyticsAlertCurrentValueQueryMigrationEnabled,
      metadata: {
        namespace: 'creator-analytics',
        name: 'isAnalyticsAlertCurrentValueQueryMigrationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorBusinessFlags.isRevenueShareAgreementsEnabled,
      metadata: {
        namespace: 'creator-business',
        name: 'isRevenueShareAgreementsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorBusinessFlags.enableVirtualTransactionsTab,
      metadata: {
        namespace: 'creator-business',
        name: 'enableVirtualTransactionsTab',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorBusinessFlags.newCreatorWallets,
      metadata: {
        namespace: 'creator-business',
        name: 'newCreatorWallets',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorBusinessFlags.walletRfiCenter,
      metadata: {
        namespace: 'creator-business',
        name: 'walletRfiCenter',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorBusinessFlags.newTransactionsFlag,
      metadata: {
        namespace: 'creator-business',
        name: 'newTransactionsFlag',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorComputeFlags.enableComputeFunctions,
      metadata: {
        namespace: 'creator-compute',
        name: 'enableComputeFunctions',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorCreationsFlags.isBadgeDefaultIconEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isBadgeDefaultIconEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isMomentsUploadEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isMomentsUploadEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isMomentsSitetestUrlParsingEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isMomentsSitetestUrlParsingEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isTextDocumentEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isTextDocumentEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isVoiceAssetEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isVoiceAssetEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isMomentsUploadLanguageSelectEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isMomentsUploadLanguageSelectEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isMomentsFeedIdEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isMomentsFeedIdEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isMomentsShareLinkEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isMomentsShareLinkEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorCreationsFlags.isMomentsModeratedTabEnabled,
      metadata: {
        namespace: 'creator-creations',
        name: 'isMomentsModeratedTabEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportAccountTranslationPreference,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportAccountTranslationPreference',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupport,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupport',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportTicketTranslation,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportTicketTranslation',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerHostedEvents,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerHostedEvents',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportCreatorTicketReroute,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportCreatorTicketReroute',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportArchive,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportArchive',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportCategoryChange,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportCategoryChange',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportSpamManagement,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportSpamManagement',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportLegacyTicketDeletionNotice,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportLegacyTicketDeletionNotice',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enablePlayerSupportTicketLifecycle,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enablePlayerSupportTicketLifecycle',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorGameopsFlags.enableEarlyTestersUserOwnedGame,
      metadata: {
        namespace: 'creator-gameops',
        name: 'enableEarlyTestersUserOwnedGame',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorPlatformFlags.isAgenticAccessEnabled,
      metadata: {
        namespace: 'creator-platform',
        name: 'isAgenticAccessEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorPlatformFlags.isTcsNoticeEnabled,
      metadata: {
        namespace: 'creator-platform',
        name: 'isTcsNoticeEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorPlatformFlags.isCreationsNavigationReorderEnabled,
      metadata: {
        namespace: 'creator-platform',
        name: 'isCreationsNavigationReorderEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorPlatformFlags.tryOnWebButtonEnabled,
      metadata: {
        namespace: 'creator-platform',
        name: 'tryOnWebButtonEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorRoadmapFlags.creatorRoadmapEnabled,
      metadata: {
        namespace: 'creator-roadmap',
        name: 'creatorRoadmapEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorServicesInsightsFlags.isCsmExtendedMetricsEnabled,
      metadata: {
        namespace: 'creator-services-insights',
        name: 'isCsmExtendedMetricsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorServicesInsightsFlags.isServerLogStructuredStackTracesEnabled,
      metadata: {
        namespace: 'creator-services-insights',
        name: 'isServerLogStructuredStackTracesEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: creatorServicesInsightsFlags.isServerRegionEnabled,
      metadata: {
        namespace: 'creator-services-insights',
        name: 'isServerRegionEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: devexFlags.shouldUseWatermarkFiatCalculation,
      metadata: {
        namespace: 'devex',
        name: 'shouldUseWatermarkFiatCalculation',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: devexFlags.isTaxDocumentationEnabled,
      metadata: {
        namespace: 'devex',
        name: 'isTaxDocumentationEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: engineNetworkingFlags.isBandwidthNetworkTabEnabled,
      metadata: {
        namespace: 'engine-networking',
        name: 'isBandwidthNetworkTabEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: extendedServicesFlags.isQueueServiceAnalyticsEnabled,
      metadata: {
        namespace: 'extended-services',
        name: 'isQueueServiceAnalyticsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: extendedServicesFlags.isBadgeServiceAnalyticsEnabled,
      metadata: {
        namespace: 'extended-services',
        name: 'isBadgeServiceAnalyticsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: financialPlatformFlags.showDevExWithholdingAmount,
      metadata: {
        namespace: 'financial-platform',
        name: 'ShowDevExWithholdingAmount',
        defaultValue: 100,
        valueType: 'number',
        contextType: 'static',
      },
    },
    {
      flag: financialPlatformFlags.showOct20ShutoffBanner,
      metadata: {
        namespace: 'financial-platform',
        name: 'ShowOct20ShutoffBanner',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: financialPlatformFlags.isTaxDocumentationOpenToDevexEligible,
      metadata: {
        namespace: 'financial-platform',
        name: 'isTaxDocumentationOpenToDevexEligible',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: financialPlatformFlags.isTaxFormDeliveryConsentEnabled,
      metadata: {
        namespace: 'financial-platform',
        name: 'isTaxFormDeliveryConsentEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: financialPlatformFlags.taxFormDeliveryConsentRolloutPercentage,
      metadata: {
        namespace: 'financial-platform',
        name: 'taxFormDeliveryConsentRolloutPercentage',
        defaultValue: 100,
        valueType: 'number',
        contextType: 'static',
      },
    },
    {
      flag: financialPlatformFlags.devexFinancialPolicyRolloutPercentage,
      metadata: {
        namespace: 'financial-platform',
        name: 'devexFinancialPolicyRolloutPercentage',
        defaultValue: 0,
        valueType: 'number',
        contextType: 'static',
      },
    },
    {
      flag: gameDiscoveryServingFlags.isAcquisitionThumbnailUpsellEnabled,
      metadata: {
        namespace: 'game-discovery-serving',
        name: 'isAcquisitionThumbnailUpsellEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: gameDiscoveryServingFlags.isHomeAcquisitionSignalsLayoutRefreshEnabled,
      metadata: {
        namespace: 'game-discovery-serving',
        name: 'isHomeAcquisitionSignalsLayoutRefreshEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: gameEngineGeometryFlags.enableMeshTextureApiRemoveIdVerification,
      metadata: {
        namespace: 'game-engine-geometry',
        name: 'enableMeshTextureApiRemoveIdVerification',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: gameEngineStreamingFlags.enableExperienceLaunchTimeChart,
      metadata: {
        namespace: 'game-engine-streaming',
        name: 'enableExperienceLaunchTimeChart',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: groupsFlags.enableGroupGameEarlyTesters,
      metadata: {
        namespace: 'groups',
        name: 'enableGroupGameEarlyTesters',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: groupsFlags.enableGroupModerationPage,
      metadata: {
        namespace: 'groups',
        name: 'enableGroupModerationPage',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: groupsFlags.enableGroupDeactivation,
      metadata: {
        namespace: 'groups',
        name: 'enableGroupDeactivation',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: groupsFlags.enableGroupDeactivationEligibilityChecks,
      metadata: {
        namespace: 'groups',
        name: 'enableGroupDeactivationEligibilityChecks',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: immersiveAdsFlags.isAdsPageRedesignEnabled,
      metadata: {
        namespace: 'immersive-ads',
        name: 'isAdsPageRedesignEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: immersiveAdsFlags.isManagedRewardedTabEnabled,
      metadata: {
        namespace: 'immersive-ads',
        name: 'isManagedRewardedTabEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: immersiveAdsFlags.isInGameTemplatePlacementEnabled,
      metadata: {
        namespace: 'immersive-ads',
        name: 'isInGameTemplatePlacementEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: immersiveAdsFlags.isRewardItemAnalyticsEnabled,
      metadata: {
        namespace: 'immersive-ads',
        name: 'isRewardItemAnalyticsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: immersiveAdsFlags.isRewardedVideoHudPromotionBannerEnabled,
      metadata: {
        namespace: 'immersive-ads',
        name: 'isRewardedVideoHudPromotionBannerEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: leaderboardsFlags.isLeaderboardConfigsEnabled,
      metadata: {
        namespace: 'leaderboards',
        name: 'isLeaderboardConfigsEnabled',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: localizationFlags.imageLocalizationSettingsEnabled,
      metadata: {
        namespace: 'localization',
        name: 'imageLocalizationSettingsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: localizationFlags.imageTranslationAllowlist,
      metadata: {
        namespace: 'localization',
        name: 'imageTranslationAllowlist',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: localizationFlags.enableImageTranslationEnrollment,
      metadata: {
        namespace: 'localization',
        name: 'enableImageTranslationEnrollment',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: localizationFlags.enableImageTranslationListingTab,
      metadata: {
        namespace: 'localization',
        name: 'enableImageTranslationListingTab',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: localizationFlags.enableSharedTranslationListComponents,
      metadata: {
        namespace: 'localization',
        name: 'enableSharedTranslationListComponents',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: matchmakingFlags.enablePlayerRouting,
      metadata: {
        namespace: 'matchmaking',
        name: 'enablePlayerRouting',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'universe',
      },
    },
    {
      flag: monetizationFlags.mockManagedPricingSummary,
      metadata: {
        namespace: 'monetization',
        name: 'mockManagedPricingSummary',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: monetizationFlags.mockManagedPricingEvents,
      metadata: {
        namespace: 'monetization',
        name: 'mockManagedPricingEvents',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: monetizationFlags.mockHardCodedPrices,
      metadata: {
        namespace: 'monetization',
        name: 'mockHardCodedPrices',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: monetizationFlags.isProductArchiveEnabled,
      metadata: {
        namespace: 'monetization',
        name: 'isProductArchiveEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: monetizationFlags.isManagedPricingHolidayFreezeAlertEnabled,
      metadata: {
        namespace: 'monetization',
        name: 'isManagedPricingHolidayFreezeAlertEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: monetizationFlags.mockShopItemsExternalEligibility,
      metadata: {
        namespace: 'monetization',
        name: 'mockShopItemsExternalEligibility',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: openCloudFlags.isApiKeyPrefillEnabled,
      metadata: {
        namespace: 'open-cloud',
        name: 'isApiKeyPrefillEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: openCloudFlags.isUniverseCreatorTargetsEnabled,
      metadata: {
        namespace: 'open-cloud',
        name: 'isUniverseCreatorTargetsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: payoutsFlags.enablePayoutWatermarkContributions,
      metadata: {
        namespace: 'payouts',
        name: 'enablePayoutWatermarkContributions',
        defaultValue: true,
        valueType: 'boolean',
        contextType: 'group',
      },
    },
    {
      flag: presetChatFlags.presetChatEnabled,
      metadata: {
        namespace: 'preset-chat',
        name: 'presetChatEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: presetChatFlags.presetChatViolationReasonsEnabled,
      metadata: {
        namespace: 'preset-chat',
        name: 'presetChatViolationReasonsEnabled',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: talentHubFlags.enableTalentHubV2,
      metadata: {
        namespace: 'talent-hub',
        name: 'enableTalentHubV2',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
    {
      flag: talentHubFlags.enableTalentHubV2M2,
      metadata: {
        namespace: 'talent-hub',
        name: 'enableTalentHubV2M2',
        defaultValue: false,
        valueType: 'boolean',
        contextType: 'static',
      },
    },
  ] as const satisfies readonly TFlagItem[];
