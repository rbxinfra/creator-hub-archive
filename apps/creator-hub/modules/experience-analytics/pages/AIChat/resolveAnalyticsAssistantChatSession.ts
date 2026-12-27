type CreatedConversation = {
  readonly id: string;
  readonly observedInUrl: boolean;
};

export type AnalyticsAssistantChatSession =
  | {
      readonly kind: 'existing';
      readonly generation: number;
      readonly conversationId: string;
    }
  | {
      readonly kind: 'fresh';
      readonly generation: number;
      readonly createdConversation: CreatedConversation | null;
      readonly ignoredConversationId: string | null;
    };

export const createAnalyticsAssistantChatSession = (
  conversationId: string | undefined,
): AnalyticsAssistantChatSession =>
  conversationId
    ? { kind: 'existing', generation: 0, conversationId }
    : {
        kind: 'fresh',
        generation: 0,
        createdConversation: null,
        ignoredConversationId: null,
      };

export const resolveAnalyticsAssistantChatSession = ({
  session,
  normalizedConversationId,
  detectedUniverseMismatch,
}: {
  readonly session: AnalyticsAssistantChatSession;
  readonly normalizedConversationId: string | undefined;
  readonly detectedUniverseMismatch: boolean;
}): AnalyticsAssistantChatSession => {
  if (session.kind === 'existing') {
    if (detectedUniverseMismatch) {
      return {
        kind: 'fresh',
        generation: session.generation + 1,
        createdConversation: null,
        ignoredConversationId: session.conversationId,
      };
    }
    if (normalizedConversationId === session.conversationId) {
      return session;
    }
    return normalizedConversationId
      ? {
          kind: 'existing',
          generation: session.generation + 1,
          conversationId: normalizedConversationId,
        }
      : {
          kind: 'fresh',
          generation: session.generation + 1,
          createdConversation: null,
          ignoredConversationId: null,
        };
  }

  if (normalizedConversationId === session.ignoredConversationId) {
    return session;
  }

  const createdConversation = session.createdConversation;
  if (createdConversation) {
    if (normalizedConversationId === createdConversation.id) {
      return createdConversation.observedInUrl
        ? session
        : {
            ...session,
            createdConversation: { ...createdConversation, observedInUrl: true },
          };
    }
    if (!createdConversation.observedInUrl && normalizedConversationId === undefined) {
      return session;
    }
    return normalizedConversationId
      ? {
          kind: 'existing',
          generation: session.generation + 1,
          conversationId: normalizedConversationId,
        }
      : {
          kind: 'fresh',
          generation: session.generation + 1,
          createdConversation: null,
          ignoredConversationId: null,
        };
  }

  if (normalizedConversationId) {
    return {
      kind: 'existing',
      generation: session.generation + 1,
      conversationId: normalizedConversationId,
    };
  }
  return session.ignoredConversationId ? { ...session, ignoredConversationId: null } : session;
};

export const recordCreatedAnalyticsAssistantConversation = (
  session: AnalyticsAssistantChatSession,
  conversationId: string,
): AnalyticsAssistantChatSession =>
  session.kind === 'fresh'
    ? {
        ...session,
        createdConversation: {
          id: conversationId,
          observedInUrl: false,
        },
      }
    : session;

export const getAnalyticsAssistantProviderKey = (session: AnalyticsAssistantChatSession): string =>
  session.kind === 'existing'
    ? `existing-conversation:${session.conversationId}`
    : `fresh-chat:${session.generation}`;
