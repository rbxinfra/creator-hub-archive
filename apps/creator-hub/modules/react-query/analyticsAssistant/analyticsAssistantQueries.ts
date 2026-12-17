import {
  queryOptions,
  skipToken,
  useInfiniteQuery,
  useQueries,
  useQuery,
} from '@tanstack/react-query';
import type { ConversationOrder } from './analyticsAssistantRequests';
import {
  getConversationFirstUserMessage,
  listAllConversationItems,
  listConversations,
} from './analyticsAssistantRequests';

const CONVERSATIONS_PAGE_SIZE = 20;

export const getConversationsQueryKey = (universeId: number) =>
  ['conversations', universeId] as const;

export const getEntrypointQuestionQueryKey = (universeId: number, questionId: string) =>
  ['analyticsAssistantOverviewQuestion', universeId, questionId] as const;

export const getSummaryReportQuestionQueryKey = (universeId: number, conversationId: string) =>
  ['analyticsAssistantSummaryReportQuestion', universeId, conversationId] as const;

export function usePendingSummaryReportQuestion(universeId: number, conversationId?: string) {
  // Observe the local handoff so it cannot expire while conversation loading is retried.
  return useQuery<string>({
    queryKey: getSummaryReportQuestionQueryKey(universeId, conversationId ?? ''),
    queryFn: skipToken,
  });
}

export const getConversationFirstMessageQueryKey = (conversationId: string, universeId: number) =>
  ['conversationFirstMessage', conversationId, universeId] as const;

export function useGetConversationFirstMessages(conversationIds: string[], universeId: number) {
  return useQueries({
    queries: conversationIds.map((conversationId) =>
      queryOptions({
        queryKey: getConversationFirstMessageQueryKey(conversationId, universeId),
        queryFn: () => getConversationFirstUserMessage(conversationId),
        enabled: universeId > 0,
        // The first message is immutable. Empty conversations can be retried on a later mount.
        staleTime: (query) => (query.state.data ? Infinity : 0),
      }),
    ),
  });
}

export function useGetConversations(universeId: number, enabled = true) {
  return useInfiniteQuery({
    queryKey: getConversationsQueryKey(universeId),
    queryFn: ({ pageParam }) =>
      listConversations(universeId, {
        limit: CONVERSATIONS_PAGE_SIZE,
        pageToken: pageParam || undefined,
      }),
    initialPageParam: '',
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.nextPageToken ? lastPage.nextPageToken : undefined,
    enabled: enabled && universeId > 0,
  });
}

export interface UseGetConversationItemsOptions {
  order?: ConversationOrder;
  pageSize?: number;
}

export function useGetConversationItems(
  conversationId: string | undefined,
  universeId: number,
  options?: UseGetConversationItemsOptions,
) {
  return useQuery({
    queryKey: ['conversationItems', conversationId, universeId, options],
    queryFn: () => {
      if (!conversationId) {
        throw new Error('Conversation ID is required');
      }

      return listAllConversationItems(conversationId, options);
    },
    enabled: !!conversationId && universeId > 0,
    staleTime: 0,
    gcTime: 0,
  });
}
