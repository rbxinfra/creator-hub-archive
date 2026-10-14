import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Locale } from '@rbx/intl';
import creatorCommunicationApi, {
  type CreatorTicketSummary,
} from '@modules/clients/creatorCommunication';
import {
  TICKET_TRANSLATION_MAX_REQUESTS,
  TICKET_TRANSLATION_POLL_INTERVAL_MS,
  TICKET_TRANSLATION_TIMEOUT_MS,
} from '../constants/timeConstants';
import { getPlayerSupportTicketTitleTranslationsQueryKey } from '../queryKeys';
import isTicketTranslationAccessError from '../utils/isTicketTranslationAccessError';
import useTicketTranslationPreference from './useTicketTranslationPreference';

interface TranslationSession {
  scope: string;
  id: number;
  ticketIds: string[];
  titles: Record<string, string>;
  startedAt: number;
  stopped: boolean;
}

interface TranslationResult {
  titles: Record<string, string>;
  complete: boolean;
}

interface Options {
  tickets: CreatorTicketSummary[];
  universeId: number;
  creatorId: string;
  locale: Locale;
  pageKey: string;
  enabled: boolean;
}

const useTicketTitleTranslations = ({
  tickets,
  universeId,
  creatorId,
  locale,
  pageKey,
  enabled,
}: Options) => {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<TranslationSession>();
  const [originalIds, setOriginalIds] = useState<string[]>([]);
  const [translateAll, setTranslateAll] = useState(false);
  const requestCount = useRef(0);
  const [savedTranslateAll, setSavedTranslateAll] = useTicketTranslationPreference(
    creatorId,
    universeId,
  );
  const sources = useMemo(
    () =>
      Object.fromEntries(
        tickets.flatMap((ticket) =>
          ticket.creatorTicketId &&
          ticket.title?.trim() &&
          !ticket.reportedToRoblox &&
          !ticket.forwardedToRoblox
            ? [[ticket.creatorTicketId, ticket.title]]
            : [],
        ),
      ),
    [tickets],
  );
  const [sourceSnapshot, setSourceSnapshot] = useState(sources);
  // Removing rows must not invalidate unchanged titles. Hidden or changed rows still reset the session.
  const preserveSnapshot =
    Object.keys(sources).length > 0 &&
    Object.entries(sources).every(([id, title]) => sourceSnapshot[id] === title) &&
    tickets.every(
      ({ creatorTicketId: id }) => !id || !sourceSnapshot[id] || sources[id] === sourceSnapshot[id],
    );
  const currentSnapshot = preserveSnapshot ? sourceSnapshot : sources;
  if (sourceSnapshot !== currentSnapshot) {
    setSourceSnapshot(currentSnapshot);
  }
  const scope = hashKey([universeId, creatorId, locale, pageKey, currentSnapshot, enabled]);
  const [previousScope, setPreviousScope] = useState(scope);
  if (previousScope !== scope) {
    setPreviousScope(scope);
    setSession(undefined);
    setOriginalIds([]);
    setTranslateAll(false);
  }
  const canTranslate = enabled && universeId > 0 && !!creatorId && Object.keys(sources).length > 0;
  const currentSession = canTranslate && session?.scope === scope ? session : undefined;
  const queryKey = useMemo(
    () => getPlayerSupportTicketTitleTranslationsQueryKey(scope, currentSession?.id ?? 0),
    [scope, currentSession?.id],
  );
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      if (!currentSession) {
        throw new Error('Missing title translation session');
      }
      requestCount.current++;
      const previous =
        queryClient.getQueryData<TranslationResult>(queryKey)?.titles ?? currentSession.titles;
      const creatorTicketIds = currentSession.ticketIds.filter(
        (id) => sources[id] && !previous[id],
      );
      if (creatorTicketIds.length === 0) {
        return { titles: previous, complete: true };
      }
      const response =
        await creatorCommunicationApi.v1beta1CreatorCommunicationApiCreatorTicketsTranslateTitlesPost(
          { translateTicketTitlesRequest: { universeId, creatorTicketIds } },
          { signal },
        );
      const titles = { ...previous };
      for (const id of creatorTicketIds) {
        const title = response.translatedTitleByTicketId?.[id];
        if (title?.trim()) {
          titles[id] = title;
        }
      }
      return {
        titles,
        complete:
          currentSession.ticketIds.every((id) => !sources[id] || titles[id]) ||
          requestCount.current >= TICKET_TRANSLATION_MAX_REQUESTS,
      };
    },
    enabled: Boolean(currentSession && !currentSession.stopped),
    refetchInterval: ({ state }) =>
      state.status === 'error' ||
      state.data?.complete ||
      !currentSession?.ticketIds.some((id) => sources[id] && !state.data?.titles[id]) ||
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
  const accessDenied = isTicketTranslationAccessError(query.error);
  const titles = useMemo(
    () => (currentSession && !accessDenied ? (query.data?.titles ?? currentSession.titles) : {}),
    [currentSession, accessDenied, query.data],
  );
  const hasPendingTitles = Boolean(
    currentSession?.ticketIds.some((id) => sources[id] && !titles[id] && !originalIds.includes(id)),
  );
  const isTranslating = Boolean(
    currentSession &&
    !currentSession.stopped &&
    !query.isError &&
    !query.data?.complete &&
    hasPendingTitles,
  );
  const isError = hasPendingTitles && !isTranslating && !accessDenied;

  if (translateAll && (isError || accessDenied)) {
    setTranslateAll(false);
  }

  useEffect(() => {
    if (!currentSession || !isTranslating) {
      return undefined;
    }
    const timer = setTimeout(
      () => {
        setSession((previous) =>
          previous?.scope === scope && previous.id === currentSession.id
            ? { ...previous, stopped: true }
            : previous,
        );
        void queryClient.cancelQueries({ queryKey, exact: true });
      },
      Math.max(0, currentSession.startedAt + TICKET_TRANSLATION_TIMEOUT_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [currentSession, isTranslating, queryClient, queryKey, scope]);

  const startTranslation = useCallback(
    (ticketIds: string[]) => {
      if (!canTranslate || isTranslating || ticketIds.length === 0) {
        return;
      }
      requestCount.current = 0;
      setSession((previous) => ({
        scope,
        id: (previous?.id ?? 0) + 1,
        ticketIds,
        titles,
        startedAt: Date.now(),
        stopped: false,
      }));
    },
    [canTranslate, isTranslating, scope, titles],
  );
  const toggleTicket = useCallback(
    (ticketId: string) => {
      if (!canTranslate || !sources[ticketId]) {
        return;
      }
      setSavedTranslateAll(false);
      setTranslateAll(false);
      if (titles[ticketId]) {
        setOriginalIds((previous) =>
          previous.includes(ticketId)
            ? previous.filter((id) => id !== ticketId)
            : [...previous, ticketId],
        );
      } else {
        setOriginalIds((previous) => previous.filter((id) => id !== ticketId));
        startTranslation([ticketId]);
      }
    },
    [canTranslate, sources, titles, startTranslation, setSavedTranslateAll],
  );
  const toggleAll = useCallback(
    (checked: boolean) => {
      if (!canTranslate) {
        return;
      }
      setSavedTranslateAll(checked);
      setTranslateAll(checked);
      setOriginalIds(checked ? [] : Object.keys(currentSnapshot));
      if (checked) {
        startTranslation(Object.keys(sources).filter((id) => !titles[id]));
      } else {
        setSession((previous) => (previous ? { ...previous, stopped: true } : previous));
        void queryClient.cancelQueries({ queryKey, exact: true });
      }
    },
    [
      canTranslate,
      currentSnapshot,
      sources,
      titles,
      startTranslation,
      queryClient,
      queryKey,
      setSavedTranslateAll,
    ],
  );
  useEffect(() => {
    if (canTranslate && !currentSession && savedTranslateAll) {
      // oxlint-disable-next-line react/set-state-in-effect -- restore localStorage by starting one bounded session after tickets load
      toggleAll(true);
    }
  }, [canTranslate, currentSession, savedTranslateAll, toggleAll]);

  const getTitle = (ticketId: string) =>
    !sources[ticketId] || originalIds.includes(ticketId) ? undefined : titles[ticketId];
  const isPending = (ticketId: string) =>
    isTranslating &&
    !!sources[ticketId] &&
    !!currentSession?.ticketIds.includes(ticketId) &&
    !titles[ticketId] &&
    !originalIds.includes(ticketId);

  return {
    canTranslate,
    translateAll,
    isTranslating,
    isError,
    toggleTicket,
    toggleAll,
    getTitle,
    isPending,
    canTranslateTicket: (id: string) => canTranslate && !!sources[id],
    isTicketDisabled: (id: string) => isTranslating && !titles[id],
  };
};

export default useTicketTitleTranslations;
