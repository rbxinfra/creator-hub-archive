import { mutationOptions, queryOptions } from '@tanstack/react-query';
import type {
  Status,
  V1Beta1MultiGetAgeRecommendationResponse,
} from '@rbx/client-experience-guidelines-service/v1';
import experienceGuidelinesServiceApiClient from '../Questionnaire/clients/experienceGuidelinesService';
import { getResponseFromError } from '../Questionnaire/clients/getResponseFromError';
import { CONTENT_UNRATED } from '../Questionnaire/constants/links';
import { getPublishingMutationRetryOptions } from './utils/publishingRetry';

// EGS rejects a repeat submit with HTTP 400 + FAILED_PRECONDITION when the universe is already
// rated. Other preconditions also use code 9, so require the already-rated message marker too.
const AlreadyRatedCode = 9;
const AlreadyRatedMessageMarker = 'already has a content maturity rating';
const BadRequestStatus = 400;

const isAlreadyRatedStatus = (body: unknown): body is Status => {
  if (typeof body !== 'object' || body === null || !('code' in body) || !('message' in body)) {
    return false;
  }
  const code = Reflect.get(body, 'code');
  const message = Reflect.get(body, 'message');
  return (
    code === AlreadyRatedCode &&
    typeof message === 'string' &&
    message.includes(AlreadyRatedMessageMarker)
  );
};

export const getSubmitSimplifiedRatingMutationOptions = (universeId: number) =>
  mutationOptions({
    ...getPublishingMutationRetryOptions(),
    mutationFn: async () => {
      try {
        return await experienceGuidelinesServiceApiClient.submitSimplifiedRating(universeId);
      } catch (error) {
        const response = getResponseFromError(error);
        if (!response || response.status !== BadRequestStatus) {
          throw error;
        }

        try {
          const body: unknown = await response.clone().json();
          if (isAlreadyRatedStatus(body)) {
            return undefined;
          }
        } catch {
          // Unparseable body — preserve the original rejection.
        }

        throw error;
      }
    },
  });

export const getAgeRecommendationsQueryKey = (universeId: number) =>
  ['experienceGuidelines', 'ageRecommendations', universeId] as const;

export const hasContentRatingFromAgeRecommendations = (
  data: V1Beta1MultiGetAgeRecommendationResponse | undefined,
  universeId: number,
): boolean => {
  const contentMaturity = data?.ageRecommendationDetailsByUniverse?.find(
    (entry) => entry.universeId === universeId,
  )?.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation?.contentMaturity;

  return !!contentMaturity && contentMaturity !== CONTENT_UNRATED;
};

export const getAgeRecommendationsQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getAgeRecommendationsQueryKey(universeId),
    queryFn: () => experienceGuidelinesServiceApiClient.multiGetAgeRecommendations([universeId]),
  });
