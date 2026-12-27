import { getBEDEV2ServiceBasePath } from './utils';
import mapMemoizeSingleParamFunction from './utils/mapMemoizeSingleParamFunction';

/**
 * See ../../docs/EXPERIMENTATION.md for instructions
 */
export enum CreatorDashboardParameters {
  ShowVrDeviceOption = 'showVrDeviceOption',
  ShowAdvancedSettingsPage = 'showAdvancedSettingsPage',
  EnableDevexEarnedRobux = 'enableDevexEarnedRobux',
  EnablePlayerFeedbackTranslationsWeb = 'EnablePlayerFeedbackTranslationsWeb',
  EnablePlayerFeedbackTranslationRetries = 'EnablePlayerFeedbackTranslationRetries',
  EnablePlayerFeedbackDetailedFilter = 'enablePlayerFeedbackDetailedFilter',
  EnableEventRequestFeaturing = 'enableEventRequestFeaturing',
  EnableCollaboratorsPageV2 = 'enableCollaboratorsPageV2',
}

export type CreatorDashboardParameterResults = {
  [CreatorDashboardParameters.ShowVrDeviceOption]: boolean | null;
  [CreatorDashboardParameters.ShowAdvancedSettingsPage]: boolean | null;
  [CreatorDashboardParameters.EnableDevexEarnedRobux]: boolean | null;
  [CreatorDashboardParameters.EnablePlayerFeedbackTranslationsWeb]: boolean | null;
  [CreatorDashboardParameters.EnablePlayerFeedbackTranslationRetries]: boolean | null;
  [CreatorDashboardParameters.EnablePlayerFeedbackDetailedFilter]: boolean | null;
  [CreatorDashboardParameters.EnableEventRequestFeaturing]: boolean | null;
  [CreatorDashboardParameters.EnableCollaboratorsPageV2]: boolean | null;
};

export enum RightsManagerParameters {
  EnableBulkFiling = 'enableBulkFiling',
  EnableOnDemandSearch = 'enableOnDemandSearch',
  EnableEditRegistration = 'enableEditRegistration',
  EnableImageSearch = 'enableImageSearch',
  EnableClaimsAgainstMe = 'enableClaimsAgainstMe',
  EnableGenAiOptOut = 'enableGenAiOptOut',
  EnableInExperienceIpReporting = 'enableInExperienceIpReporting',
  EnableIpContentSearch = 'enableIpContentSearch',
  EnableTrademark = 'enableTrademark',
}

export type RightsManagerParameterResults = {
  [RightsManagerParameters.EnableBulkFiling]: boolean | null;
  [RightsManagerParameters.EnableOnDemandSearch]: boolean | null;
  [RightsManagerParameters.EnableEditRegistration]: boolean | null;
  [RightsManagerParameters.EnableImageSearch]: boolean | null;
  [RightsManagerParameters.EnableClaimsAgainstMe]: boolean | null;
  [RightsManagerParameters.EnableGenAiOptOut]: boolean | null;
  [RightsManagerParameters.EnableInExperienceIpReporting]: boolean | null;
  [RightsManagerParameters.EnableIpContentSearch]: boolean | null;
  [RightsManagerParameters.EnableTrademark]: boolean | null;
};

export enum LicenseManagerParameters {
  EnableIPRecommender = 'enableIPRecommender',
  EnableContentBadges = 'enableContentBadges',
}

export type LicenseManagerParameterResults = {
  [LicenseManagerParameters.EnableIPRecommender]: boolean | null;
  [LicenseManagerParameters.EnableContentBadges]: boolean | null;
};

enum CreatorHomeDiscoveryParameters {
  LicenseSwimlanePlacement = 'licenseSwimlanePlacement',
}

export type CreatorHomeDiscoveryParameterResults = {
  [CreatorHomeDiscoveryParameters.LicenseSwimlanePlacement]: string | null;
};

enum CreatorHubHomePageOpportunitiesSectionParameters {
  EnableSignalLookup = 'enableSignalLookup',
  AlwaysShow = 'alwaysShow',
}

export type CreatorHubHomePageOpportunitiesSectionParameterResults = {
  [CreatorHubHomePageOpportunitiesSectionParameters.EnableSignalLookup]: boolean;
  [CreatorHubHomePageOpportunitiesSectionParameters.AlwaysShow]: boolean;
};

enum CreatorHubLandingPageParameters {}

export type CreatorHubLandingPageParametersResults = Record<string, boolean | null>;

enum CreatorHubNavigationParameters {}

export type CreatorHubNavigationParameterResults = Record<string, never>;

export enum CreatorHubNavigationUserParameters {
  ShowEditInStudioButton = 'showEditInStudioButton',
  EnableCreationsNavLayout = 'enableCreationsIPNavLayout',
}

export type CreatorHubNavigationUserParameterResults = {
  [CreatorHubNavigationUserParameters.ShowEditInStudioButton]: boolean | null;
  [CreatorHubNavigationUserParameters.EnableCreationsNavLayout]: boolean | null;
};

export enum CreatorHubPublishingParameters {
  EnableMultiAssetSearch = 'enableMultiAssetSearch',
}

export type CreatorHubPublishingParameterResults = {
  [CreatorHubPublishingParameters.EnableMultiAssetSearch]: boolean | null;
};

export enum CreatorHubCreationsPermissionParameters {
  EnableAudienceReachOnOverview = 'enableAudienceReachOnOverviewPage',
  EnableAudienceControls = 'enableAudienceControls',
  EnableAtRiskAnnotationOnExperiences = 'enableAtRiskAnnotationOnExperiences',
  EnableAudiencesReplacement = 'enableAudiencesReplacement',
}

export type CreatorHubCreationsPermissionParameterResults = {
  [CreatorHubCreationsPermissionParameters.EnableAudienceReachOnOverview]: boolean | null;
  [CreatorHubCreationsPermissionParameters.EnableAudienceControls]: boolean | null;
  [CreatorHubCreationsPermissionParameters.EnableAtRiskAnnotationOnExperiences]: boolean | null;
  [CreatorHubCreationsPermissionParameters.EnableAudiencesReplacement]: boolean | null;
};

export enum TalentHubParameters {
  EnableTalentHubV2 = 'enableTalentHubV2',
  EnableTalentHubV2M2 = 'enableTalentHubV2M2',
}

export type TalentHubParameterResults = {
  [TalentHubParameters.EnableTalentHubV2]: number | boolean | null;
  [TalentHubParameters.EnableTalentHubV2M2]: number | boolean | null;
};

export enum CreatorSuccessOrganizationsParameters {}

export type CreatorSuccessOrganizationsParameterResults = {};

enum CreatorHubExperienceWebhooksParameters {
  EnableExperienceWebhooks = 'enableExperienceWebhooks',
}

export type CreatorHubExperienceWebhooksParameterResults = {
  [CreatorHubExperienceWebhooksParameters.EnableExperienceWebhooks]: boolean | null;
};

enum CreatorHubGameAppealsParameters {
  GameAppealsEnabled = 'gameAppealsEnabled',
}

export type CreatorHubGameAppealsParameterResults = {
  [CreatorHubGameAppealsParameters.GameAppealsEnabled]: boolean | null;
};

export enum IXPLayers {
  CreatorDashboard = 'CreatorDashboard',
  CreatorHomeDiscovery = 'CreatorHomeDiscovery',
  CreatorHubHomePageOpportunitiesSection = 'CreatorHub.HomePage.OpportunitiesSection.UserId',
  CreatorHubLandingPage = 'CreatorHub.LandingPage',
  CreatorHubNavigation = 'CreatorHub.Navigation',
  CreatorHubNavigationUser = 'CreatorHub.Navigation.User',
  CreatorHubPublishing = 'CreatorHub.Publishing.UserId',
  LicenseManager = 'CreatorDashboard.LicenseManager',
  RightsManager = 'CreatorDashboard.RightsManager',
  CreatorSuccessOrganizations = 'CreatorSuccess.OrganizationsV2',
  CreatorHubCreationsPermission = 'CreatorHub.Creations.Permission',
  CreatorHubExperienceWebhooks = 'CreatorHub.ExperienceWebhooks.UserId',
  CreatorHubGameAppeals = 'CreatorHub.GameAppeals.UserId',
  TalentHub = 'CreatorHub.TalentHub.UserId',
}

type IXPParamEnum = Record<string, string>;
// NOTE(gperkins@ 20221026): For layers with universe units, we don't need to send the params -- we get all of them back by default
const IXPParameters: Record<IXPLayers, IXPParamEnum> = {
  [IXPLayers.CreatorDashboard]: CreatorDashboardParameters,
  [IXPLayers.CreatorHomeDiscovery]: CreatorHomeDiscoveryParameters,
  [IXPLayers.CreatorHubHomePageOpportunitiesSection]:
    CreatorHubHomePageOpportunitiesSectionParameters,
  [IXPLayers.CreatorHubLandingPage]: CreatorHubLandingPageParameters,
  [IXPLayers.CreatorHubNavigation]: CreatorHubNavigationParameters,
  [IXPLayers.CreatorHubNavigationUser]: CreatorHubNavigationUserParameters,
  [IXPLayers.CreatorHubPublishing]: CreatorHubPublishingParameters,
  [IXPLayers.LicenseManager]: LicenseManagerParameters,
  [IXPLayers.RightsManager]: RightsManagerParameters,
  [IXPLayers.CreatorSuccessOrganizations]: CreatorSuccessOrganizationsParameters,
  [IXPLayers.CreatorHubCreationsPermission]: CreatorHubCreationsPermissionParameters,
  [IXPLayers.CreatorHubExperienceWebhooks]: CreatorHubExperienceWebhooksParameters,
  [IXPLayers.CreatorHubGameAppeals]: CreatorHubGameAppealsParameters,
  [IXPLayers.TalentHub]: TalentHubParameters,
};

export type TIXPParameterResults = {
  [IXPLayers.CreatorDashboard]: CreatorDashboardParameterResults;
  [IXPLayers.CreatorHomeDiscovery]: CreatorHomeDiscoveryParameterResults;
  [IXPLayers.CreatorHubHomePageOpportunitiesSection]: CreatorHubHomePageOpportunitiesSectionParameterResults;
  [IXPLayers.CreatorHubLandingPage]: CreatorHubLandingPageParametersResults;
  [IXPLayers.CreatorHubNavigation]: CreatorHubNavigationParameterResults;
  [IXPLayers.CreatorHubNavigationUser]: CreatorHubNavigationUserParameterResults;
  [IXPLayers.CreatorHubPublishing]: CreatorHubPublishingParameterResults;
  [IXPLayers.LicenseManager]: LicenseManagerParameterResults;
  [IXPLayers.RightsManager]: RightsManagerParameterResults;
  [IXPLayers.CreatorSuccessOrganizations]: CreatorSuccessOrganizationsParameterResults;
  [IXPLayers.CreatorHubCreationsPermission]: CreatorHubCreationsPermissionParameterResults;
  [IXPLayers.CreatorHubExperienceWebhooks]: CreatorHubExperienceWebhooksParameterResults;
  [IXPLayers.CreatorHubGameAppeals]: CreatorHubGameAppealsParameterResults;
  [IXPLayers.TalentHub]: TalentHubParameterResults;
};

async function fetchIXPParametersForCurrentUserUncached<Layer extends IXPLayers>(
  layer: Layer,
): Promise<TIXPParameterResults[Layer]> {
  const baseURL = getBEDEV2ServiceBasePath('product-experimentation-platform');
  const paramList = Object.values(IXPParameters[layer]).join(',');
  const url = `${baseURL}/v1/projects/1/layers/${layer}/values?parameters=${paramList}`;
  const response = await fetch(url, {
    // NOTE(gperkins@ 20220901): the IXP layer is based on userid, so we need to send cookies cross-origin
    credentials: 'include',
  });
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- response.json() is untyped
  return response.json() as Promise<TIXPParameterResults[Layer]>;
}

export const fetchIXPParametersForCurrentUser = mapMemoizeSingleParamFunction(
  fetchIXPParametersForCurrentUserUncached,
);
