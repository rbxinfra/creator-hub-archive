import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { getConversationsQueryKey } from './analyticsAssistantQueries';
import { deleteConversation, type ListConversationsResponse } from './analyticsAssistantRequests';

const CONVERSATION_QUERY_NAMES = new Set([
  'conversation',
  'conversationHistory',
  'conversationItems',
  'conversationFirstMessage',
]);

export function useDeleteConversation(universeId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteConversation,
    // Surface offline failures so a paused mutation cannot lock the confirmation dialog.
    networkMode: 'always',
    onSuccess: async (_, conversationId) => {
      const queryKey = getConversationsQueryKey(universeId);
      // An older list response must not put the deleted row back in the sidebar.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<InfiniteData<ListConversationsResponse>>(queryKey, (current) =>
        current
          ? {
              ...current,
              pages: current.pages.map((page) => ({
                ...page,
                data: page.data.filter(({ id }) => id !== conversationId),
              })),
            }
          : current,
      );

      const conversationQueries = {
        predicate: (query: { queryKey: readonly unknown[] }) =>
          typeof query.queryKey[0] === 'string' &&
          CONVERSATION_QUERY_NAMES.has(query.queryKey[0]) &&
          query.queryKey[1] === conversationId &&
          query.queryKey[2] === universeId,
      };
      await queryClient.cancelQueries(conversationQueries);
      queryClient.removeQueries(conversationQueries);
      // Reconcile pagination in the background without delaying the chat reset.
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
