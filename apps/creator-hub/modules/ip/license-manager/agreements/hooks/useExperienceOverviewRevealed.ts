import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import { EXPERIENCE_OVERVIEW_REVEALED_QUERY_KEY } from '../../queryKeys';

/**
 * Remembers, for the rest of the session, that the IP holder clicked Generate on a candidate's
 * experience overview so revisiting the match shows the overview without generating again.
 */
export const useExperienceOverviewRevealed = (agreementCandidateId?: string) => {
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;
  const queryClient = useQueryClient();

  const { data: isRevealed } = useQuery({
    queryKey: EXPERIENCE_OVERVIEW_REVEALED_QUERY_KEY(accountId, agreementCandidateId),
    queryFn: () =>
      queryClient.getQueryData<boolean>(
        EXPERIENCE_OVERVIEW_REVEALED_QUERY_KEY(accountId, agreementCandidateId),
      ) ?? false,
    initialData: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const markRevealed = useCallback(() => {
    queryClient.setQueryData(
      EXPERIENCE_OVERVIEW_REVEALED_QUERY_KEY(accountId, agreementCandidateId),
      true,
    );
  }, [accountId, agreementCandidateId, queryClient]);

  return { isRevealed, markRevealed };
};
