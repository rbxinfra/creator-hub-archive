import type { QueryClient } from '@tanstack/react-query';
import {
  CreatorTicketSpamFilter,
  type GetTicketAsCreatorResponse,
  type SearchCreatorTicketsResponse,
} from '@modules/clients/creatorCommunication';
import {
  getPlayerSupportTicketDetailQueryKey,
  PLAYER_SUPPORT_QUERY_SPAM_FILTER_INDEX,
} from '../queryKeys';

export const PlayerSupportSpamChange = {
  MarkedAsSpam: 'markedAsSpam',
  MarkedAsNotSpam: 'markedAsNotSpam',
  Deleted: 'deleted',
} as const;
export type PlayerSupportSpamChange =
  (typeof PlayerSupportSpamChange)[keyof typeof PlayerSupportSpamChange];

const isTicketVisibleAfterSpamChange = (
  change: PlayerSupportSpamChange,
  queryKey: readonly unknown[],
): boolean => {
  if (change === PlayerSupportSpamChange.Deleted) {
    return false;
  }
  const spamFilter = queryKey[PLAYER_SUPPORT_QUERY_SPAM_FILTER_INDEX];
  if (spamFilter === CreatorTicketSpamFilter.PotentialSpam) {
    return change === PlayerSupportSpamChange.MarkedAsSpam;
  }
  if (spamFilter === CreatorTicketSpamFilter.Normal) {
    return change === PlayerSupportSpamChange.MarkedAsNotSpam;
  }
  return true;
};

/**
 * Moves tickets between the cached spam and non-spam lists after a spam change, and
 * drops deleted tickets from every list.
 */
export const applySpamChangeToTicketCaches = (
  queryClient: QueryClient,
  creatorTicketIds: readonly string[],
  change: PlayerSupportSpamChange,
): void => {
  if (creatorTicketIds.length === 0) {
    return;
  }
  const changedIds = new Set(creatorTicketIds);
  const isPotentialSpam = change === PlayerSupportSpamChange.MarkedAsSpam;

  queryClient
    .getQueriesData<SearchCreatorTicketsResponse>({ queryKey: ['playerSupportTickets'] })
    .forEach(([queryKey, cached]) => {
      if (!cached?.creatorTicketSummaries) {
        return;
      }

      let removedCount = 0;
      const creatorTicketSummaries = cached.creatorTicketSummaries.flatMap((ticket) => {
        if (!ticket.creatorTicketId || !changedIds.has(ticket.creatorTicketId)) {
          return [ticket];
        }
        if (isTicketVisibleAfterSpamChange(change, queryKey)) {
          return [{ ...ticket, isPotentialSpam }];
        }
        removedCount += 1;
        return [];
      });

      queryClient.setQueryData<SearchCreatorTicketsResponse>(queryKey, {
        ...cached,
        creatorTicketSummaries,
        totalMatchedCount:
          cached.totalMatchedCount === undefined
            ? undefined
            : Math.max(0, cached.totalMatchedCount - removedCount),
      });
    });

  changedIds.forEach((creatorTicketId) => {
    const detailQueryKey = getPlayerSupportTicketDetailQueryKey(creatorTicketId);
    if (change === PlayerSupportSpamChange.Deleted) {
      void queryClient.invalidateQueries({ queryKey: detailQueryKey, refetchType: 'none' });
      return;
    }
    const cachedDetail = queryClient.getQueryData<GetTicketAsCreatorResponse>(detailQueryKey);
    if (cachedDetail?.creatorTicket?.summary) {
      queryClient.setQueryData<GetTicketAsCreatorResponse>(detailQueryKey, {
        ...cachedDetail,
        creatorTicket: {
          ...cachedDetail.creatorTicket,
          summary: { ...cachedDetail.creatorTicket.summary, isPotentialSpam },
        },
      });
    }
  });

  // The search index can lag behind the write. An immediate refetch would bring the
  // moved rows back from stale list data, so mark the caches stale without refetching.
  void queryClient.invalidateQueries({
    queryKey: ['playerSupportTickets'],
    refetchType: 'none',
  });
};
