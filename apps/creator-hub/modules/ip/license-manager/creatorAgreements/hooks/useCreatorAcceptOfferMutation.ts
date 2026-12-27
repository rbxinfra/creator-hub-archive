import { captureException } from '@sentry/nextjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { AGREEMENT_COUNTS_QUERY_KEY, AGREEMENTS_QUERY_KEY } from '../../queryKeys';

export const useCreatorAcceptOfferMutation = (agreementId: string) => {
  const queryClient = useQueryClient();
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;

  return useMutation({
    mutationFn: async () => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }

      return contentLicensingClient.acceptAgreementOffer(accountId, agreementId);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: AGREEMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: AGREEMENT_COUNTS_QUERY_KEY }),
      ]),
    onError: (error) => {
      captureException(error, {
        tags: { module: 'license-manager', operation: 'creatorAcceptOffer' },
        extra: { agreementId, accountId },
      });
    },
  });
};
