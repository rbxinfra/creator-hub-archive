import { useMutation } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

export type AckCurrentAccountData = {
  ackId: string;
};

export default function useAckCurrentAccount() {
  const mutation = useMutation({
    mutationFn: async (data: AckCurrentAccountData) => rightsClient.ackCurrentAccount(data.ackId),
  });

  return mutation;
}
