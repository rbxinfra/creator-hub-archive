import { useQuery, useMutation, useQueryClient, skipToken } from '@tanstack/react-query';
import { ResourceType as TransferResourceType } from '@rbx/client-ownership-transfer-api/v1';
import type { TransferCreator, TransferResource } from '@modules/clients/ownershipTransferApi';
import ownershipTransferClient from '@modules/clients/ownershipTransferApi';

type TQueryOptions = {
  refetchOnWindowFocus: boolean;
  enabled?: boolean;
};

const getOwnershipTransferQueryKey = (
  method: string,
  resourceType: TransferResourceType,
  resourceId: number,
): unknown[] => {
  return ['ownershipTransfer', method, resourceType, resourceId];
};

const GET_LATEST_TRANSFER_KEY = 'getLatestTransfer';
const useGetLatestTransfer = (
  resourceType: TransferResourceType,
  resourceId: number | undefined,
) => {
  return useQuery({
    queryKey: getOwnershipTransferQueryKey(GET_LATEST_TRANSFER_KEY, resourceType, resourceId ?? 0),
    queryFn:
      !resourceType || !resourceId
        ? skipToken
        : async () => {
            const response = await ownershipTransferClient.getLatestTransfer({
              resourceType,
              resourceId,
            });
            return response;
          },
  });
};

const useGetInvalidTargets = (resourceType: TransferResourceType, resourceId: number) => {
  return useQuery({
    queryKey: getOwnershipTransferQueryKey('getInvalidTargets', resourceType, resourceId),
    enabled: !!resourceType && !!resourceId,
    queryFn: async () => {
      const resource = { resourceType, resourceId };
      const response = await ownershipTransferClient.listInvalidTargets(resource);
      return response.invalidTargets;
    },
  });
};

type TUseCreateTransferRequest = {
  currentCreator: TransferCreator;
  targetCreator: TransferCreator;
  resource: TransferResource;
};

const useCreateTransfer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ currentCreator, targetCreator, resource }: TUseCreateTransferRequest) => {
      return ownershipTransferClient.createTransfer(currentCreator, targetCreator, resource);
    },
    onSuccess: (_, variables) => {
      const {
        resource: { resourceType, resourceId },
      } = variables;
      void queryClient.invalidateQueries({
        queryKey: getOwnershipTransferQueryKey(GET_LATEST_TRANSFER_KEY, resourceType, resourceId),
      });
    },
  });
};

type TUseAcceptTransferRequest = TransferResource;

const useAcceptTransfer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ resourceId, resourceType }: TUseAcceptTransferRequest) => {
      return ownershipTransferClient.acceptLatestTransfer({ resourceType, resourceId });
    },
    onSettled: (_, _err, variables) => {
      void queryClient.refetchQueries({
        queryKey: getOwnershipTransferQueryKey(
          GET_LATEST_TRANSFER_KEY,
          variables.resourceType,
          variables.resourceId,
        ),
      });
    },
  });
};

const useRejectTransfer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ resourceId, resourceType }: TUseAcceptTransferRequest) => {
      return ownershipTransferClient.rejectLatestTransfer({ resourceType, resourceId });
    },
    onSettled: (_, _err, variables) => {
      void queryClient.refetchQueries({
        queryKey: getOwnershipTransferQueryKey(
          GET_LATEST_TRANSFER_KEY,
          variables.resourceType,
          variables.resourceId,
        ),
        type: 'all',
      });
    },
  });
};

const useTransferResourceEligibility = (
  resourceType: TransferResourceType,
  resourceId: number | undefined,
  queryOptions?: TQueryOptions,
) => {
  return useQuery({
    enabled:
      (queryOptions?.enabled ?? true) &&
      resourceType !== TransferResourceType.Invalid &&
      !!resourceId,
    queryKey: getOwnershipTransferQueryKey('eligibility', resourceType, resourceId ?? 0),
    queryFn: async () => {
      if (resourceType === TransferResourceType.Group && resourceId) {
        return ownershipTransferClient.getGroupEligibility(resourceId);
      }
      if (resourceType === TransferResourceType.Universe && resourceId) {
        return ownershipTransferClient.getUniverseEligibility(resourceId);
      }
      return null;
    },
    refetchOnWindowFocus: queryOptions?.refetchOnWindowFocus,
  });
};

const useCancelTransfer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (resource: TUseAcceptTransferRequest) => {
      return ownershipTransferClient.cancelLatestTransfer(resource);
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: getOwnershipTransferQueryKey(
          GET_LATEST_TRANSFER_KEY,
          variables.resourceType,
          variables.resourceId,
        ),
        refetchType: 'all',
      });
    },
  });
};

const useAcknowledgeExpiredTransfer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (resource: TUseAcceptTransferRequest) => {
      return ownershipTransferClient.acknowledgeTransfer(resource);
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: getOwnershipTransferQueryKey(
          GET_LATEST_TRANSFER_KEY,
          variables.resourceType,
          variables.resourceId,
        ),
        refetchType: 'all',
      });
    },
  });
};

export {
  useGetLatestTransfer,
  useGetInvalidTargets,
  useCreateTransfer,
  useAcceptTransfer,
  useRejectTransfer,
  useTransferResourceEligibility,
  useCancelTransfer,
  useAcknowledgeExpiredTransfer,
};
