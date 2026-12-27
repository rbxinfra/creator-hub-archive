import { createContext, useContext } from 'react';

type WatermarkConversation = {
  universeId: number;
  conversationId: string | undefined;
};

// Null means the chart is outside the assistant conversation. Inside a conversation, a
// missing ID means the watermark must wait rather than label the chart as a query surface.
const WatermarkConversationContext = createContext<WatermarkConversation | null>(null);

export const WatermarkConversationProvider = WatermarkConversationContext.Provider;

export const useWatermarkConversation = (): WatermarkConversation | null =>
  useContext(WatermarkConversationContext);
