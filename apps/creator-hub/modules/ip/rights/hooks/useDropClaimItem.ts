import { useMutation } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

export type DropClaimItemData = {
  accountId: string;
  claimId: string;
  claimItemId: string;
};

export default function useDropClaimItem(onSuccess: () => void, onError: () => void) {
  const mutation = useMutation({
    mutationFn: async (data: DropClaimItemData) =>
      rightsClient.dropClaimItem(data.accountId, data.claimId, data.claimItemId),
    onSuccess,
    onError,
  });

  return mutation;
}
