import { mutationOptions } from '@tanstack/react-query';
import experienceGuidelinesServiceApiClient from '../Questionnaire/clients/experienceGuidelinesService';

export const getSubmitSimplifiedRatingMutationOptions = (universeId: number) =>
  mutationOptions({
    mutationFn: async () => experienceGuidelinesServiceApiClient.submitSimplifiedRating(universeId),
  });
