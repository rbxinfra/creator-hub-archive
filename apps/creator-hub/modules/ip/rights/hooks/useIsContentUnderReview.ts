import { useQuery } from '@tanstack/react-query';
import rightsClient from '@modules/clients/rights';

const isContentUnderReviewKey = 'rightsClient/isContentUnderReview';

export const useIsContentUnderReview = (
  ownerContentId: string,
  pageSize: number,
  pageToken: string,
) => {
  const response = useQuery({
    queryKey: [isContentUnderReviewKey, ownerContentId, pageSize, pageToken],
    queryFn: async () => {
      return rightsClient.isContentUnderReview(ownerContentId ?? '', pageSize, pageToken);
    },
  });

  return response;
};
