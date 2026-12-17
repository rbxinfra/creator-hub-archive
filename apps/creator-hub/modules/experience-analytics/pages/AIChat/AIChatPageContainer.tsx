'use memo';

import type { FC } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import {
  isAnalyticsAssistantChatEnabled as isAnalyticsAssistantChatEnabledFlag,
  isAnalyticsAssistantChatHistoryEnabled as isAnalyticsAssistantChatHistoryEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import AIChatPage from '@modules/ai-chat/components/layout/AIChatPage';
import { AIChatProvider, useAIChatContext } from '@modules/ai-chat/providers/AIChatProvider';
import ConversationUnavailableState from '@modules/analytics-assistant/components/history/ConversationUnavailableState';
import type { ChatSendSource } from '@modules/analytics-assistant/hooks/useAnalyticsChat';
import { useGetConversationHistory } from '@modules/analytics-assistant/hooks/useGetConversationHistory';
import type { AnalyticsChatMessage } from '@modules/analytics-assistant/types/AnalyticsChatTypes';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import {
  getConversationFirstMessageQueryKey,
  getConversationsQueryKey,
  getEntrypointQuestionQueryKey,
  getSummaryReportQuestionQueryKey,
  usePendingSummaryReportQuestion,
} from '@modules/react-query/analyticsAssistant/analyticsAssistantQueries';
import {
  createAnalyticsAssistantChatSession,
  getAnalyticsAssistantProviderKey,
  recordCreatedAnalyticsAssistantConversation,
  resolveAnalyticsAssistantChatSession,
} from './resolveAnalyticsAssistantChatSession';

const EMPTY_MESSAGES: AnalyticsChatMessage[] = [];

// Taking the question out of the cache before sending also makes effect replays safe.
const SendEntrypointQuestion: FC<{
  queryKey: QueryKey;
  firstMessageKey?: QueryKey;
  source?: ChatSendSource;
}> = ({ queryKey, firstMessageKey, source }) => {
  const queryClient = useQueryClient();
  const { sendMessage } = useAIChatContext();
  useEffect(() => {
    const text = queryClient.getQueryData<string>(queryKey);
    if (text) {
      queryClient.removeQueries({ queryKey, exact: true });
      sendMessage({ text }, { source });
      if (firstMessageKey) {
        queryClient.setQueryData(firstMessageKey, text);
      }
    }
  }, [queryKey, firstMessageKey, queryClient, sendMessage, source]);
  return null;
};

const ExperienceAnalyticsAIChatPageContainer: FC = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id: universeId } = useUniverseResource();
  const { ready: isFetched, value: isAnalyticsAssistantChatEnabledValue } = useFlag(
    isAnalyticsAssistantChatEnabledFlag,
  );
  const {
    ready: isAnalyticsAssistantChatHistoryReady,
    value: isAnalyticsAssistantChatHistoryEnabledValue,
  } = useFlag(isAnalyticsAssistantChatHistoryEnabledFlag);
  const isAnalyticsAssistantChatHistoryEnabled =
    isAnalyticsAssistantChatHistoryReady && isAnalyticsAssistantChatHistoryEnabledValue;
  const shouldRedirectToNotFound = isFetched && !isAnalyticsAssistantChatEnabledValue;

  const [queryParamValues, setQueryParamValues] = useQueryParams([
    AnalyticsQueryParams.ConversationId,
    AnalyticsQueryParams.OverviewQuestionId,
    AnalyticsQueryParams.PerformanceQuestionId,
  ]);
  const performanceQuestionId = queryParamValues[AnalyticsQueryParams.PerformanceQuestionId];
  const questionId =
    performanceQuestionId ?? queryParamValues[AnalyticsQueryParams.OverviewQuestionId];
  const conversationId = queryParamValues[AnalyticsQueryParams.ConversationId];

  const normalizedConversationId = Array.isArray(conversationId)
    ? conversationId[0]
    : (conversationId ?? undefined);

  const [chatSession, setChatSession] = useState(() =>
    createAnalyticsAssistantChatSession(normalizedConversationId),
  );
  const urlSynchronizedChatSession = resolveAnalyticsAssistantChatSession({
    session: chatSession,
    normalizedConversationId,
    detectedUniverseMismatch: false,
  });
  if (urlSynchronizedChatSession !== chatSession) {
    setChatSession(urlSynchronizedChatSession);
  }
  const existingConversationId =
    urlSynchronizedChatSession.kind === 'existing'
      ? urlSynchronizedChatSession.conversationId
      : undefined;

  const { data: pendingReportQuestion } = usePendingSummaryReportQuestion(
    universeId,
    existingConversationId,
  );

  const {
    isLoading: isHistoryLoading,
    error: historyError,
    refetch: refetchHistory,
    conversationData,
    initialMessages,
    inProgressMessageId,
    shouldResume,
  } = useGetConversationHistory(existingConversationId, universeId);

  const metaUniverseId = conversationData?.conversation?.metadata?.universeId;
  const detectedUniverseMismatch =
    existingConversationId !== undefined &&
    universeId > 0 &&
    metaUniverseId != null &&
    metaUniverseId !== universeId;
  const resolvedChatSession = resolveAnalyticsAssistantChatSession({
    session: urlSynchronizedChatSession,
    normalizedConversationId,
    detectedUniverseMismatch,
  });
  if (resolvedChatSession !== urlSynchronizedChatSession) {
    setChatSession(resolvedChatSession);
  }

  const shouldLoadExistingConversation = resolvedChatSession.kind === 'existing';
  const isLoading = shouldLoadExistingConversation && isHistoryLoading;
  const error = shouldLoadExistingConversation ? historyError : null;
  const shouldClearMismatchedConversationId =
    resolvedChatSession.kind === 'fresh' &&
    resolvedChatSession.ignoredConversationId === normalizedConversationId;

  useEffect(() => {
    if (!shouldClearMismatchedConversationId) {
      return;
    }
    setQueryParamValues(
      { [AnalyticsQueryParams.ConversationId]: undefined },
      { skipHistory: true },
    );
  }, [setQueryParamValues, shouldClearMismatchedConversationId]);

  useEffect(() => {
    if (!shouldRedirectToNotFound) {
      return;
    }
    void router.replace('/404');
  }, [shouldRedirectToNotFound, router]);

  const isFreshChat = resolvedChatSession.kind === 'fresh';
  const effectiveInitialMessages = isFreshChat ? EMPTY_MESSAGES : initialMessages;
  const effectiveInProgressMessageId = isFreshChat ? undefined : inProgressMessageId;
  const effectiveShouldResume = isFreshChat ? false : shouldResume;
  const effectiveCanSendMessage = isFreshChat
    ? true
    : (conversationData?.conversation?.permissions?.canSendMessage ?? false);

  const handleConversationCreated = useCallback(
    (newConversationId: string, initialMessage?: string) => {
      setChatSession((currentSession) =>
        recordCreatedAnalyticsAssistantConversation(currentSession, newConversationId),
      );
      setQueryParamValues({
        [AnalyticsQueryParams.ConversationId]: newConversationId,
        [AnalyticsQueryParams.OverviewQuestionId]: undefined,
        [AnalyticsQueryParams.PerformanceQuestionId]: undefined,
      });
      if (isAnalyticsAssistantChatHistoryEnabled) {
        if (initialMessage?.trim()) {
          queryClient.setQueryData(
            getConversationFirstMessageQueryKey(newConversationId, universeId),
            initialMessage.trim(),
          );
        }
        void queryClient.invalidateQueries({
          queryKey: getConversationsQueryKey(universeId),
        });
      }
    },
    [isAnalyticsAssistantChatHistoryEnabled, queryClient, setQueryParamValues, universeId],
  );

  const handleRetryHistory = useCallback(() => {
    void refetchHistory();
  }, [refetchHistory]);

  if (!isFetched || isLoading || shouldRedirectToNotFound) {
    return <PageLoading />;
  }

  if (error && getResponseFromError(error)?.status === 404) {
    return <ConversationUnavailableState />;
  }

  if (error) {
    if (pendingReportQuestion) {
      return <LoadError onReload={handleRetryHistory} />;
    }
    return <ErrorPage errorCode={StatusCodes.BAD_REQUEST} />;
  }

  return (
    <AIChatProvider
      // Remount when switching from an existing conversation to a fresh chat so
      // useAnalyticsChat reinitializes its internal conversation id. Keep the
      // key stable after a newly created id is written back to the URL.
      key={getAnalyticsAssistantProviderKey(resolvedChatSession)}
      universeId={universeId}
      conversationId={
        resolvedChatSession.kind === 'existing' ? resolvedChatSession.conversationId : undefined
      }
      initialMessages={effectiveInitialMessages}
      inProgressMessageId={effectiveInProgressMessageId}
      shouldResume={effectiveShouldResume}
      onConversationCreated={handleConversationCreated}
      canSendMessage={effectiveCanSendMessage}>
      {isFreshChat && !conversationId && typeof questionId === 'string' && (
        <SendEntrypointQuestion
          queryKey={getEntrypointQuestionQueryKey(universeId, questionId)}
          source={performanceQuestionId ? 'performance' : undefined}
        />
      )}
      {resolvedChatSession.kind === 'existing' && effectiveCanSendMessage && (
        <SendEntrypointQuestion
          source='summaryReport'
          queryKey={getSummaryReportQuestionQueryKey(
            universeId,
            resolvedChatSession.conversationId,
          )}
          firstMessageKey={getConversationFirstMessageQueryKey(
            resolvedChatSession.conversationId,
            universeId,
          )}
        />
      )}
      <AIChatPage />
    </AIChatProvider>
  );
};

export default ExperienceAnalyticsAIChatPageContainer;
