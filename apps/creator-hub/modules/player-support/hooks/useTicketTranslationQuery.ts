import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Locale } from '@rbx/intl';
import creatorCommunicationApi, {
  type CreatorTicket,
  type GetTicketAsCreatorResponse,
  type TicketComment,
  TranslationStatus,
} from '@modules/clients/creatorCommunication';
import {
  TICKET_TRANSLATION_MAX_REQUESTS,
  TICKET_TRANSLATION_POLL_INTERVAL_MS,
  TICKET_TRANSLATION_TIMEOUT_MS,
} from '../constants/timeConstants';
import {
  getPlayerSupportTicketDetailQueryKey,
  getPlayerSupportTicketTranslationQueryKey,
} from '../queryKeys';
import isTicketTranslationAccessError from '../utils/isTicketTranslationAccessError';
import useTicketTranslationPreference from './useTicketTranslationPreference';

interface TranslationSession {
  scope: string;
  id: number;
  startedAt: number;
  stopped: boolean;
  showOriginal: boolean;
}

interface TranslationData {
  messages: (string | undefined)[];
  pendingMessages: boolean[];
  notTranslatableMessages: boolean[];
  failedMessages: boolean[];
  sourceLanguageCode: string | undefined;
  complete: boolean;
  sourceChanged: boolean;
  redactedTicket: CreatorTicket | undefined;
}

interface TicketTranslationOptions {
  ticketId: string | undefined;
  ticket: CreatorTicket | undefined;
  creatorId: string;
  locale: Locale;
  enabled: boolean;
}

const getSourceSnapshot = (comments: TicketComment[] = []) =>
  JSON.stringify(
    comments.map(({ author, message, createTime, commentEnum, userCommentEnum }) => [
      author,
      message,
      createTime,
      commentEnum,
      userCommentEnum,
    ]),
  );

const useTicketTranslationQuery = ({
  ticketId,
  ticket,
  creatorId,
  locale,
  enabled,
}: TicketTranslationOptions) => {
  const queryClient = useQueryClient();
  const universeId = ticket?.summary?.universeId ?? 0;
  const {
    translateAll: savedTranslateAll,
    ticketSelections,
    isLoading: isPreferenceLoading,
  } = useTicketTranslationPreference(creatorId, universeId, locale);
  const shouldTranslate = ticketId ? (ticketSelections[ticketId] ?? savedTranslateAll) : false;
  const [session, setSession] = useState<TranslationSession>();
  const requestCount = useRef(0);
  const sourceSnapshot = getSourceSnapshot(ticket?.comments);
  const scope = hashKey([ticketId, creatorId, universeId, locale, sourceSnapshot]);
  const eligibleComments = (ticket?.comments ?? []).map(
    (comment) =>
      Boolean(comment.message?.trim()) &&
      comment.author !== String(ticket?.summary?.universeId) &&
      comment.commentEnum == null &&
      comment.userCommentEnum == null,
  );
  const canTranslate = Boolean(
    enabled &&
    ticketId &&
    creatorId &&
    // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
    !ticket?.summary?.reportedToRoblox &&
    // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
    !ticket?.summary?.forwardedToRoblox &&
    eligibleComments.some(Boolean),
  );
  if (session && (!canTranslate || session.scope !== scope)) {
    setSession(undefined);
  }
  const currentSession = canTranslate && session?.scope === scope ? session : undefined;
  const sessionId = currentSession?.id ?? 0;
  const queryKey = useMemo(
    () =>
      getPlayerSupportTicketTranslationQueryKey(
        ticketId ?? '',
        creatorId,
        locale,
        sourceSnapshot,
        sessionId,
      ),
    [ticketId, creatorId, locale, sourceSnapshot, sessionId],
  );

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<TranslationData> => {
      if (!ticketId || !ticket || !currentSession) {
        throw new Error('Missing ticket translation session');
      }
      const requestNumber = ++requestCount.current;
      const response =
        await creatorCommunicationApi.v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdTranslatePost(
          {
            creatorTicketId: ticketId,
            v1beta1CreatorCommunicationApiCreatorTicketsCreatorTicketIdTranslatePostRequest: {},
          },
          { signal },
        );
      const returned = response.creatorTicket;
      // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
      const reportedToRoblox = returned?.summary?.reportedToRoblox === true;
      // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
      const forwardedToRoblox = returned?.summary?.forwardedToRoblox === true;
      const redacted = reportedToRoblox || forwardedToRoblox;
      const sourceChanged = !redacted && getSourceSnapshot(returned?.comments) !== sourceSnapshot;
      const previous = queryClient.getQueryData<TranslationData>(queryKey);
      const messages =
        redacted || sourceChanged
          ? []
          : (ticket.comments ?? []).map((comment, index) => {
              const translated = returned?.comments?.[index]?.translatedMessage;
              return translated && translated !== comment.message
                ? translated
                : previous?.messages[index];
            });
      const notTranslatableMessages = eligibleComments.map(
        (eligible, index) =>
          eligible &&
          (returned?.comments?.[index]?.translationStatus === TranslationStatus.NotTranslatable ||
            previous?.notTranslatableMessages[index] === true),
      );
      const failedMessages = eligibleComments.map(
        (eligible, index) =>
          eligible &&
          messages[index] == null &&
          !returned?.comments?.[index]?.translatedMessage &&
          (returned?.comments?.[index]?.translationStatus === TranslationStatus.Failed ||
            previous?.failedMessages[index] === true),
      );
      const pendingMessages = eligibleComments.map(
        (eligible, index) =>
          eligible &&
          !notTranslatableMessages[index] &&
          !failedMessages[index] &&
          messages[index] == null &&
          !returned?.comments?.[index]?.translatedMessage &&
          previous?.pendingMessages[index] !== false,
      );
      const sourceLanguages = new Set(
        (returned?.comments ?? []).flatMap((comment, index) =>
          eligibleComments[index] ? [comment.sourceLanguageCode] : [],
        ),
      );
      return {
        messages,
        pendingMessages,
        notTranslatableMessages: redacted || sourceChanged ? [] : notTranslatableMessages,
        failedMessages: redacted || sourceChanged ? [] : failedMessages,
        sourceLanguageCode:
          !redacted && !sourceChanged && sourceLanguages.size === 1
            ? sourceLanguages.values().next().value
            : undefined,
        complete:
          redacted ||
          sourceChanged ||
          !pendingMessages.some(Boolean) ||
          requestNumber >= TICKET_TRANSLATION_MAX_REQUESTS,
        sourceChanged,
        redactedTicket: redacted ? returned : undefined,
      };
    },
    enabled: Boolean(currentSession && !currentSession.stopped),
    refetchInterval: ({ state }) =>
      state.status === 'error' ||
      state.data?.complete ||
      requestCount.current >= TICKET_TRANSLATION_MAX_REQUESTS
        ? false
        : TICKET_TRANSLATION_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    retry: false,
    gcTime: 0,
  });

  const data = currentSession ? query.data : undefined;
  const isAccessDenied = Boolean(currentSession && isTicketTranslationAccessError(query.error));
  const isTranslating = Boolean(
    currentSession && !currentSession.stopped && !query.isError && !data?.complete,
  );

  useEffect(() => {
    if (!currentSession || !isTranslating) {
      return undefined;
    }
    const remaining = Math.max(
      0,
      currentSession.startedAt + TICKET_TRANSLATION_TIMEOUT_MS - Date.now(),
    );
    const timer = setTimeout(() => {
      setSession((previous) =>
        previous?.id === sessionId && previous.scope === scope
          ? { ...previous, stopped: true }
          : previous,
      );
      void queryClient.cancelQueries({ queryKey, exact: true });
    }, remaining);
    return () => clearTimeout(timer);
  }, [currentSession, isTranslating, queryClient, queryKey, scope, sessionId]);

  useEffect(() => {
    if (!ticketId) {
      return;
    }
    const detailQueryKey = getPlayerSupportTicketDetailQueryKey(ticketId);
    if (data?.redactedTicket || isAccessDenied) {
      // Redaction belongs to the ticket cache, not the toggle. Cancel older reads before replacing it.
      void queryClient.cancelQueries({ queryKey: detailQueryKey, exact: true });
      queryClient.setQueryData<GetTicketAsCreatorResponse>(detailQueryKey, {
        creatorTicket: data?.redactedTicket,
      });
    } else if (data?.sourceChanged) {
      void queryClient.invalidateQueries({ queryKey: detailQueryKey, exact: true });
    }
  }, [data?.sourceChanged, data?.redactedTicket, isAccessDenied, queryClient, ticketId]);

  const startTranslation = useCallback(() => {
    if (!canTranslate || isTranslating) {
      return;
    }
    requestCount.current = 0;
    setSession((previous) => ({
      scope,
      id: (previous?.id ?? 0) + 1,
      startedAt: Date.now(),
      stopped: false,
      showOriginal: false,
    }));
  }, [canTranslate, isTranslating, scope]);

  useEffect(() => {
    if (canTranslate && !isPreferenceLoading && !currentSession && shouldTranslate) {
      // oxlint-disable-next-line react/set-state-in-effect -- restore the saved preference with one bounded session after the ticket loads
      startTranslation();
    }
  }, [canTranslate, isPreferenceLoading, currentSession, shouldTranslate, startTranslation]);

  const toggleOriginal = useCallback(() => {
    setSession((previous) =>
      previous?.scope === scope ? { ...previous, showOriginal: !previous.showOriginal } : previous,
    );
  }, [scope]);

  const hasTranslation = Boolean(!isAccessDenied && data?.messages.some(Boolean));
  const hasUnavailableTranslation = Boolean(
    !isAccessDenied && data?.notTranslatableMessages.some(Boolean),
  );
  return {
    canTranslate,
    startTranslation,
    toggleOriginal,
    isTranslating,
    isAccessDenied,
    isError: Boolean(
      currentSession &&
      !isTranslating &&
      !isAccessDenied &&
      !data?.sourceChanged &&
      !data?.redactedTicket &&
      (query.isError ||
        currentSession.stopped ||
        data?.pendingMessages.some(Boolean) === true ||
        data?.failedMessages.some(Boolean) === true),
    ),
    hasTranslation,
    hasUnavailableTranslation,
    isTranslationUnavailable:
      hasUnavailableTranslation &&
      !hasTranslation &&
      !data?.pendingMessages.some(Boolean) &&
      !data?.failedMessages.some(Boolean),
    showOriginal: currentSession?.showOriginal ?? false,
    messages: hasTranslation && !currentSession?.showOriginal ? data?.messages : undefined,
    pendingMessages:
      isTranslating && !currentSession?.showOriginal
        ? (data?.pendingMessages ?? eligibleComments)
        : undefined,
    sourceLanguageCode: hasTranslation ? data?.sourceLanguageCode : undefined,
    // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
    reportedToRoblox: data?.redactedTicket?.summary?.reportedToRoblox ?? false,
    // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
    forwardedToRoblox: data?.redactedTicket?.summary?.forwardedToRoblox ?? false,
  };
};

export default useTicketTranslationQuery;
