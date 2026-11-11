import { useQuery } from '@tanstack/react-query';
import { startOfToday } from '@rbx/core';
import { useUniverseEligibility } from '@rbx/creator-publishing/Questionnaire';
import experienceGuidelinesService from '@modules/clients/experienceGuidelinesService';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { isPrivateAudience } from '@modules/creations/common/audiences';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import useConfigurationRequestAllowed from '@modules/providers/game/hooks/useConfigurationRequestAllowed';
import { getUniverseConfiguration } from '@modules/react-query/develop/universeApiRequest';
import { useUniverseResource } from '../../hooks/useChartResourceProvider';

const AGE_RECOMMENDATION_QUERY_KEY = 'experienceGuidelinesService/getDetailedGuidelinesForBanner';
const UNRATED_CONTENT_MATURITY = 'unrated';

export enum UnratedExperienceBannerType {
  Unrated = 'unrated',
  GracePeriod = 'gracePeriod',
}

const isUniversePublic = async (universeId: number, enableAudiencesReplacement: boolean) => {
  const universeDetails = await getUniverseConfiguration(universeId);
  if (enableAudiencesReplacement) {
    return !isPrivateAudience(universeDetails?.audiences);
  }
  return universeDetails?.privacyType === 'Public';
};

export const useGetExperienceUnratedBannerTypeOrNull = () => {
  const { id: universeId } = useUniverseResource();
  const isConfigurationRequestAllowed = useConfigurationRequestAllowed();
  const {
    params: { enableAudiencesReplacement },
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);
  const audiencesReplacementOn = enableAudiencesReplacement === true;

  const { data, isSuccess, isFetchedAfterMount } = useQuery({
    queryKey: [AGE_RECOMMENDATION_QUERY_KEY, universeId, audiencesReplacementOn],
    queryFn: async () => {
      if (!universeId) {
        return null;
      }

      // Check if the universe is public first
      const universeIsPublic = await isUniversePublic(universeId, audiencesReplacementOn);
      if (!universeIsPublic) {
        return null;
      }

      const response = await experienceGuidelinesService.getDetailedGuidelines(universeId);
      const submitBy = response.submitBy ? new Date(response.submitBy) : null;
      const contentMaturity =
        response.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation
          ?.contentMaturity;

      if (submitBy && startOfToday() < submitBy) {
        return UnratedExperienceBannerType.GracePeriod;
      }

      return contentMaturity === UNRATED_CONTENT_MATURITY
        ? UnratedExperienceBannerType.Unrated
        : null;
    },
    enabled: !!universeId && isConfigurationRequestAllowed,
  });

  // Eligibility only matters once there is a banner to show. Checking it after the banner query
  // succeeds also skips users without access to the experience, who would get a 403. Wait for a
  // fetch since mount so cached banner data from an earlier visit cannot skip that access check.
  const { data: eligibilityData, isLoading } = useUniverseEligibility(
    isSuccess && isFetchedAfterMount && data != null ? universeId : undefined,
  );
  if (isLoading || eligibilityData?.eligibility !== 'Allowed') {
    return null;
  }

  return data ?? null;
};
