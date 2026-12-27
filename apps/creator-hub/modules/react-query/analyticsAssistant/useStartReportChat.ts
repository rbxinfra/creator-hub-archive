import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import {
  getConversationsQueryKey,
  getSummaryReportQuestionQueryKey,
} from './analyticsAssistantQueries';
import { createReportConversation, type ReportContextType } from './analyticsAssistantRequests';

export function useStartReportChat(
  universeId: number,
  insightId: string,
  contextType: ReportContextType,
) {
  const router = useRouter();
  const queryClient = useQueryClient();
  // A navigation retry can use the conversation already created for this report.
  const createdConversationId = useRef<string | undefined>(undefined);
  const isCurrentReport = useRef(false);
  useEffect(() => {
    isCurrentReport.current = true;
    return () => {
      isCurrentReport.current = false;
    };
  }, []);

  return useMutation({
    networkMode: 'always',
    retry: false,
    mutationFn: async (question: string) => {
      if (!createdConversationId.current) {
        const { conversation } = await createReportConversation(universeId, insightId, contextType);
        createdConversationId.current = conversation.id;
        void queryClient.invalidateQueries({ queryKey: getConversationsQueryKey(universeId) });
      }
      if (!isCurrentReport.current) {
        return;
      }
      const conversationId = createdConversationId.current;
      const queryKey = getSummaryReportQuestionQueryKey(universeId, conversationId);
      queryClient.setQueryData(queryKey, question);
      try {
        const opened = await router.push({
          pathname: dashboard.getAnalyticsAgentUrl(universeId),
          query: { [AnalyticsQueryParams.ConversationId]: conversationId },
        });
        if (!opened) {
          throw new Error('Conversation navigation was cancelled');
        }
      } catch (error) {
        queryClient.removeQueries({ queryKey, exact: true });
        throw error;
      }
    },
  });
}
