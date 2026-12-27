import { captureException } from '@sentry/nextjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  AgreementsCreateInternalLicenseAgreementRequest,
  CreateInternalLicenseAgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { AGREEMENT_COUNTS_QUERY_KEY, AGREEMENTS_QUERY_KEY } from '../../queryKeys';

export const useCreateInternalLicenseAgreementMutation = () => {
  const queryClient = useQueryClient();
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;

  return useMutation({
    mutationFn: async (
      request: AgreementsCreateInternalLicenseAgreementRequest,
    ): Promise<CreateInternalLicenseAgreementResponse> => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }
      return contentLicensingClient.createInternalLicenseAgreement(accountId, request);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: AGREEMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: AGREEMENT_COUNTS_QUERY_KEY }),
      ]),
    onError: (error, request) => {
      captureException(error, {
        tags: { module: 'license-manager', operation: 'createInternalLicenseAgreement' },
        extra: { accountId, request },
      });
    },
  });
};
