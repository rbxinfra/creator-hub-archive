import { captureException } from '@sentry/nextjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  ContentBadgeResponse,
  ContentBadgeUpdateRequest,
  SetContentBadgesResponse,
} from '@rbx/client-content-licensing-api/v1';
import contentLicensingClient from '@modules/clients/contentLicensing';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { AGREEMENTS_QUERY_KEY } from '../../queryKeys';

/** The most updates the service accepts in one request. */
const MAX_UPDATES_PER_REQUEST = 100;

export interface SetContentBadgesParams {
  agreementId: string;
  contentBadges: ContentBadgeUpdateRequest[];
}

export const useSetContentBadgesMutation = () => {
  const queryClient = useQueryClient();
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;

  return useMutation({
    mutationFn: async ({
      agreementId,
      contentBadges,
    }: SetContentBadgesParams): Promise<SetContentBadgesResponse> => {
      if (!accountId) {
        throw new Error('Missing account ID');
      }

      const saved: ContentBadgeResponse[] = [];
      for (let start = 0; start < contentBadges.length; start += MAX_UPDATES_PER_REQUEST) {
        // oxlint-disable-next-line no-await-in-loop -- a failed request stops the rest from being sent
        const response = await contentLicensingClient.setContentBadges(accountId, agreementId, {
          contentBadges: contentBadges.slice(start, start + MAX_UPDATES_PER_REQUEST),
        });
        saved.push(...(response.contentBadges ?? []));
      }
      return { contentBadges: saved };
    },
    // Also refreshes the badge counts on the agreements lists.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AGREEMENTS_QUERY_KEY }),
    onError: (error, { agreementId, contentBadges }) => {
      captureException(error, {
        tags: { module: 'license-manager', operation: 'setContentBadges' },
        extra: { agreementId, accountId, contentBadges },
      });
    },
  });
};
