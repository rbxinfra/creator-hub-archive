import { useMutation } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

export type SubmitClaimData = {
  accountId: string;
  claimId: string;
};

export default function useSubmitClaim() {
  const mutation = useMutation({
    mutationFn: async (data: SubmitClaimData) =>
      rightsClient.submitClaim(data.accountId, data.claimId),
  });

  return mutation;
}
