import type {
  ConversationsCreateConversationRequest,
  ConversationsSendMessageRequest,
  ConversationsCancelMessageRequest,
  CreateConversationResponse,
  GetConversationResponse,
  ConversationPermissions,
  ListConversationItemsResponse,
  ListConversationsResponse,
  ConversationItem,
  GetConversationStreamResponse,
  SendMessageResponse,
  StreamNotificationEnvelope,
} from '@rbx/client-analytics-assistant-api/v2';
import {
  ConversationsApi,
  MessageStatus,
  Order,
  type ContentPart,
} from '@rbx/client-analytics-assistant-api/v2';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';

const configuration = createClientConfiguration('analytics-assistant', 'bedev2');

const conversationsApi = new ConversationsApi(configuration);

export type {
  CreateConversationResponse,
  GetConversationResponse,
  ConversationPermissions,
  ListConversationItemsResponse,
  ListConversationsResponse,
  ConversationItem,
  ContentPart,
  GetConversationStreamResponse,
  SendMessageResponse,
  StreamNotificationEnvelope,
};

export { Order as ConversationOrder, MessageStatus };

/** Page size for each list-items request while paginating full conversation history. */
const DEFAULT_CONVERSATION_ITEMS_PAGE_SIZE = 100;

export const createConversation = async (
  universeId: number,
): Promise<CreateConversationResponse> => {
  const request: ConversationsCreateConversationRequest = {
    universeId,
  };

  return conversationsApi.conversationsCreateConversation({
    conversationsCreateConversationRequest: request,
  });
};

export type ReportContextType = 'summaryReport' | 'playerFeedbackReport';

export const createReportConversation = (
  universeId: number,
  insightId: string,
  contextType: ReportContextType,
) =>
  conversationsApi.conversationsCreateConversationWithContext({
    conversationsCreateConversationWithContextRequest: {
      universeId,
      context: { type: contextType, source: { insightId } },
    },
  });

/**
 * Send a new user turn as structured content parts. The API requires exactly
 * one of `content` or `input`, and `input` is deprecated (the server normalizes
 * it to a single text part), so every turn is sent as `content`: a text turn is
 * `[{ type: 'text', text }]`, a clarifying-question answer is `[{ type: 'data', data }]`.
 */
export const sendMessage = async (
  conversationId: string,
  universeId: number,
  content: ContentPart[],
): Promise<SendMessageResponse> => {
  const request: ConversationsSendMessageRequest = {
    universeId,
    content,
  };

  return conversationsApi.conversationsSendMessage({
    conversationId,
    conversationsSendMessageRequest: request,
  });
};

export const getConversation = async (conversationId: string): Promise<GetConversationResponse> =>
  conversationsApi.conversationsGetConversation({ conversationId });

export const listConversations = async (
  universeId: number,
  options?: {
    limit?: number;
    pageToken?: string;
  },
): Promise<ListConversationsResponse> =>
  conversationsApi.conversationsListConversations({
    universeId,
    limit: options?.limit,
    pageToken: options?.pageToken,
  });

export const listConversationItems = async (
  conversationId: string,
  options?: {
    limit?: number;
    pageToken?: string;
    order?: Order;
  },
): Promise<ListConversationItemsResponse> => {
  return conversationsApi.conversationsListConversationItems({
    conversationId,
    limit: options?.limit,
    pageToken: options?.pageToken,
    order: options?.order,
  });
};

export interface ListAllConversationItemsOptions {
  order?: Order;
  pageSize?: number;
}

/** Read only as far as the first user message for an untitled history entry. */
export const getConversationFirstUserMessage = async (conversationId: string): Promise<string> => {
  let pageToken: string | undefined;
  do {
    const page = await listConversationItems(conversationId, {
      limit: 1,
      order: Order.Ascending,
      pageToken,
    });
    const firstUserMessage = page.data.find((item) => item.message?.role === 'user')?.message;
    if (firstUserMessage) {
      return (firstUserMessage.content ?? [])
        .filter((part) => part.type === 'text')
        .map((part) => part.text ?? '')
        .join(' ')
        .trim();
    }
    pageToken = page.hasMore ? (page.nextPageToken ?? undefined) : undefined;
  } while (pageToken);
  return '';
};

export const listAllConversationItems = async (
  conversationId: string,
  options?: ListAllConversationItemsOptions,
): Promise<ConversationItem[]> => {
  const order = options?.order ?? Order.Ascending;
  const pageSize = options?.pageSize ?? DEFAULT_CONVERSATION_ITEMS_PAGE_SIZE;
  const items: ConversationItem[] = [];
  let pageToken: string | undefined;

  while (true) {
    const response = await listConversationItems(conversationId, {
      limit: pageSize,
      pageToken,
      order,
    });

    items.push(...(response.data ?? []));

    if (!response.hasMore || response.nextPageToken == null) {
      break;
    }

    pageToken = response.nextPageToken;
  }

  return items;
};

export const getConversationStream = async (
  conversationId: string,
  messageId: string,
  after?: number,
): Promise<GetConversationStreamResponse> => {
  return conversationsApi.conversationsGetConversationStream({
    conversationId,
    messageId,
    after,
  });
};

export const cancelMessage = async (
  conversationId: string,
  universeId: number,
): Promise<object> => {
  const request: ConversationsCancelMessageRequest = {
    universeId,
  };

  return conversationsApi.conversationsCancelMessage({
    conversationId,
    conversationsCancelMessageRequest: request,
  });
};

export const deleteConversation = async (conversationId: string): Promise<void> =>
  conversationsApi.conversationsDeleteConversation({ conversationId });
