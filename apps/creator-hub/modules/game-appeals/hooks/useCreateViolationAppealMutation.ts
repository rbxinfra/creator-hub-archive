import { useMutation, useQueryClient } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import { useAuthentication } from '@modules/authentication/providers';
import creatorTransparencyClient, {
  type ViolationDetails,
} from '@modules/clients/creatorTransparency';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { getGameViolationDetailsQueryKey } from './useGameViolationDetails';
import { getGameViolationsQueryKey } from './useGameViolations';

const useCreateViolationAppealMutation = (universeId: number, violationId: string) => {
  const queryClient = useQueryClient();
  const { user } = useAuthentication();
  return useMutation({
    mutationFn: (message: string) =>
      creatorTransparencyClient.createUniverseViolationAppeal(universeId, violationId, message),
    onSuccess: (appeal) => {
      queryClient.setQueryData<ViolationDetails>(
        getGameViolationDetailsQueryKey(universeId, violationId),
        (details) =>
          details && {
            ...details,
            canAppeal: false,
            appeals: [{ ...appeal, submitterUserId: user?.id }, ...details.appeals],
          },
      );
      void queryClient.invalidateQueries({
        queryKey: getGameViolationDetailsQueryKey(universeId, violationId),
      });
    },
    onError: async (error) => {
      const status = getResponseFromError(error)?.status;
      if (status === StatusCodes.FORBIDDEN || status === StatusCodes.NOT_FOUND) {
        void queryClient.invalidateQueries({ queryKey: getGameViolationsQueryKey(universeId) });
      } else if (status === StatusCodes.CONFLICT) {
        // Waiting means the dialog reports the conflict only once Send an appeal is greyed out,
        // so closing it can't focus a button that the refetch is about to replace.
        await queryClient.invalidateQueries({
          queryKey: getGameViolationDetailsQueryKey(universeId, violationId),
        });
      }
    },
  });
};

export default useCreateViolationAppealMutation;
