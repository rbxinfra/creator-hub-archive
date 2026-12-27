import { useQuery } from '@tanstack/react-query';
import experienceGuidelinesServiceApiClient from '@modules/clients/experienceGuidelinesService';
import {
  ContentMayVaryDescriptor,
  transientQueryRetry,
  transientQueryRetryDelay,
} from '../constants/audienceReachConstants';
import type { ContentRatingDetails } from '../types/audienceReach';

export const contentRatingDetailsQueryKey = (universeId: number) =>
  ['experienceGuidelinesService', 'contentRatingDetails', universeId] as const;

export const useContentRatingDetails = (universeId: number) => {
  return useQuery({
    queryKey: contentRatingDetailsQueryKey(universeId),
    queryFn: async (): Promise<ContentRatingDetails> => {
      const response =
        await experienceGuidelinesServiceApiClient.getDetailedGuidelinesV2(universeId);

      if (!response) {
        return {
          ratingLabel: null,
          minimumAge: 0,
          descriptors: [],
          isUnrated: true,
          isContentMayVary: false,
        };
      }

      const ageRecommendation =
        response.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation;
      const contentMaturity = ageRecommendation?.contentMaturity;
      const isUnrated = contentMaturity === 'unrated' || !contentMaturity;

      const ratingLabel = ageRecommendation?.displayName ?? null;
      const minimumAge = ageRecommendation?.minimumAge ?? 0;

      const descriptorUsages =
        response.ageRecommendationDetails?.experienceDescriptorUsages?.items ?? [];
      const descriptors = descriptorUsages
        .map((item) => item.experienceDescriptor?.displayName)
        .filter((name): name is string => !!name);
      // experience-guidelines matches this descriptor name case-insensitively.
      const isContentMayVary = descriptorUsages.some(
        (item) => item.contains === true && item.name?.toLowerCase() === ContentMayVaryDescriptor,
      );

      return { ratingLabel, minimumAge, descriptors, isUnrated, isContentMayVary };
    },
    enabled: !!universeId,
    retry: transientQueryRetry,
    retryDelay: transientQueryRetryDelay,
  });
};
