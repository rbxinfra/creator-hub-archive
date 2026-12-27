import type { TTag, UnifiedLogger } from '@rbx/unified-logger';
import type ChatTabOptions from '../enums/ChatTabOptions';

// Page tag for the Chat experience.
export const CHAT_TAG: TTag = 'experiences/chat';

// Click-event names for discrete Chat-level actions.
export enum ChatEventName {
  SelectTab = 'chat.selectTab',
}

export const universeIdParameter = (universeId: number | undefined) => ({
  universeId: universeId != null ? String(universeId) : '',
});

/** Logs a Chat page tab switch. */
export const logChatSelectTab = (
  client: UnifiedLogger,
  { universeId, tab }: { universeId: number | undefined; tab: ChatTabOptions },
) => {
  client.logClickEvent({
    eventName: ChatEventName.SelectTab,
    parameters: {
      ...universeIdParameter(universeId),
      tab,
    },
    tags: [CHAT_TAG],
  });
};
