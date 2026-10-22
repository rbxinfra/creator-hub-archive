import { useMutation, useQueryClient } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import creatorTransparencyClient from '@modules/clients/creatorTransparency';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { getGameViolationsQueryKey } from './useGameViolations';

const useCreateViolationAppealMutation = (universeId: number, violationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: string) =>
      creatorTransparencyClient.createUniverseViolationAppeal(universeId, violationId, message),
    onError: (error) => {
      const status = getResponseFromError(error)?.status;
      if (status === StatusCodes.FORBIDDEN || status === StatusCodes.NOT_FOUND) {
        void queryClient.invalidateQueries({ queryKey: getGameViolationsQueryKey(universeId) });
      }
    },
  });
};

export default useCreateViolationAppealMutation;
