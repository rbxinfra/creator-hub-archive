import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ReleaseStatus } from '@rbx/client-experience-releases-api/v1';
import { updateExperienceReleaseStatus } from '@modules/clients/experienceReleasesRequests';
import { getExperienceReleaseStatusQueryKeys } from '@modules/react-query/experience-releases/experienceReleasesQueries';

export const useUpdateReleaseStatus = (universeId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (isEnabled: boolean) =>
      updateExperienceReleaseStatus({
        createReleaseStatusRequest: {
          universeId,
          releaseStatus: isEnabled ? ReleaseStatus.Beta : ReleaseStatus.None,
        },
      }),
    onSuccess: async () => {
      const experienceReleaseQueryKeys = getExperienceReleaseStatusQueryKeys(universeId);
      await Promise.all(
        experienceReleaseQueryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
};
