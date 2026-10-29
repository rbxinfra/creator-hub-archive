import { useQuery } from '@tanstack/react-query';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { listAll } from '@modules/clients/utils';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { GET_CONTENT_BADGES_BY_AGREEMENT_QUERY_KEY } from '../../queryKeys';

const DEFAULT_PAGE_SIZE = 100;

interface UseGetContentBadgesByAgreementParams {
  agreementId?: string | null;
  enabled?: boolean;
}

export const useGetContentBadgesByAgreement = ({
  agreementId,
  enabled = true,
}: UseGetContentBadgesByAgreementParams) => {
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;

  return useQuery({
    queryKey: GET_CONTENT_BADGES_BY_AGREEMENT_QUERY_KEY(accountId, agreementId ?? undefined),
    queryFn: async () => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }
      if (!agreementId) {
        throw new Error('Missing agreement ID');
      }

      return listAll({
        api: (pageToken) =>
          contentLicensingClient.listContentBadgesByAgreement(
            accountId,
            agreementId,
            DEFAULT_PAGE_SIZE,
            pageToken,
          ),
        getItems: (response) => response.contentBadges ?? [],
        getPageToken: (response) => response.nextPageToken ?? undefined,
      });
    },
    enabled: enabled && !!accountId && !!agreementId,
    retry: 0,
  });
};
