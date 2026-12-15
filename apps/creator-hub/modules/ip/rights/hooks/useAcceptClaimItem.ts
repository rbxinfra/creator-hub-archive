import { useMutation } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

export type AcceptClaimItemData = {
  accountId: string;
  claimId: string;
  claimItemId: string;
};

export default function useAcceptClaimItem() {
  const mutation = useMutation({
    mutationFn: async (data: AcceptClaimItemData) =>
      rightsClient.acceptClaimItem(data.accountId, data.claimId, data.claimItemId),
  });

  return mutation;
}
