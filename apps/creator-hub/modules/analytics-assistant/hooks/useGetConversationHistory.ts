import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MessageStatus } from '@rbx/client-analytics-assistant-api/v2';
import {
  getConversation,
  listAllConversationItems,
  type ConversationItem,
  type GetConversationResponse,
} from '@modules/react-query/analyticsAssistant/analyticsAssistantRequests';
import { transformConversationItemsToUIMessages } from '../utils/transformConversationItems';

export const getConversationHistoryQueryKey = (
  conversationId: string | undefined,
  universeId: number,
) => ['conversationHistory', conversationId, universeId] as const;

export interface ConversationHistoryData {
  conversationData: GetConversationResponse;
  items: ConversationItem[];
  inProgressMessageId: string | undefined;
}

function getActiveMessageId(items: ConversationItem[], discoveredId: string | undefined) {
  // A response can finish between reading details and reading saved history.
  // Saved terminal messages take precedence over the earlier active-response lookup.
  if (discoveredId) {
    const savedMessage = items.find((item) => item.id === discoveredId)?.message;
    if (!savedMessage || savedMessage.status === MessageStatus.InProgress) {
      return discoveredId;
    }
  }
  // Legacy conversations still expose their active response as a history item.
  const lastItem = items.at(-1);
  return lastItem?.message?.role === 'assistant' &&
    lastItem.message.status === MessageStatus.InProgress
    ? lastItem.id
    : undefined;
}

export function useGetConversationHistory(conversationId: string | undefined, universeId: number) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: getConversationHistoryQueryKey(conversationId, universeId),
    queryFn: async ({ signal }): Promise<ConversationHistoryData> => {
      if (!conversationId) {
        throw new Error('Conversation ID is required');
      }
      const conversationData = await getConversation(conversationId);
      signal.throwIfAborted();
      const conversationUniverseId = conversationData.conversation.metadata?.universeId;
      if (conversationUniverseId != null && conversationUniverseId !== universeId) {
        // Let the page clear a URL from another universe without loading its history.
        return { conversationData, items: [], inProgressMessageId: undefined };
      }
      const discoveredId = conversationData.conversation.inProgressMessageId ?? undefined;
      const items = await listAllConversationItems(conversationId);
      signal.throwIfAborted();
      const inProgressMessageId = getActiveMessageId(items, discoveredId);
      return {
        conversationData,
        items,
        inProgressMessageId,
      };
    },
    enabled: !!conversationId && universeId > 0,
    // This snapshot seeds the chat once. The transport owns updates after mounting.
    staleTime: Infinity,
    gcTime: 0,
  });

  const initialMessages = useMemo(
    () =>
      transformConversationItemsToUIMessages(
        (data?.items ?? []).filter((item) => item.message?.status !== MessageStatus.InProgress),
      ),
    [data?.items],
  );

  return {
    isLoading,
    error,
    refetch,
    conversationData: data?.conversationData,
    initialMessages,
    inProgressMessageId: data?.inProgressMessageId,
    shouldResume: Boolean(data?.inProgressMessageId),
  };
}
