import { useQuery } from '@tanstack/react-query';
import { startOfToday } from '@rbx/core';
import { useUniverseEligibility } from '@rbx/creator-publishing/Questionnaire';
import experienceGuidelinesService from '@modules/clients/experienceGuidelinesService';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { isPrivateAudience } from '@modules/creations/common/audiences';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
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
  const {
    params: { enableAudiencesReplacement },
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);
  const audiencesReplacementOn = enableAudiencesReplacement === true;

  const { data } = useQuery({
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
    enabled: !!universeId,
  });

  const { data: eligibilityData, isLoading } = useUniverseEligibility(universeId);
  if (isLoading || eligibilityData?.eligibility !== 'Allowed') {
    return null;
  }

  return data ?? null;
};
