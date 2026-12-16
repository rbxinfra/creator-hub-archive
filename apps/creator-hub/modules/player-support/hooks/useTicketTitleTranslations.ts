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
  notTranslatableIds: string[];
  failedIds: string[];
  startedAt: number;
  stopped: boolean;
  isAutomatic: boolean;
}

interface TranslationResult {
  titles: Record<string, string>;
  notTranslatableIds: string[];
  failedIds: string[];
  complete: boolean;
}

interface Options {
  tickets: CreatorTicketSummary[];
  universeId: number;
  creatorId: string;
  locale: Locale;
  pageKey: string;
  enabled: boolean;
  onPreferenceSaveError?: () => void;
}

const useTicketTitleTranslations = ({
  tickets,
  universeId,
  creatorId,
  locale,
  pageKey,
  enabled,
  onPreferenceSaveError,
}: Options) => {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<TranslationSession>();
  const [originalIds, setOriginalIds] = useState<string[]>([]);
  const [translateAll, setTranslateAll] = useState(false);
  const requestCount = useRef(0);
  const {
    translateAll: savedTranslateAll,
    setTranslateAll: setSavedTranslateAll,
    isAccountPreference,
    isLoading: isPreferenceLoading,
    ticketSelections,
    setTicketSelections,
    clearTicketSelections,
  } = useTicketTranslationPreference(creatorId, universeId, locale);
  const sources = useMemo(
    () =>
      Object.fromEntries(
        tickets.flatMap((ticket) =>
          ticket.creatorTicketId &&
          ticket.title?.trim() &&
          // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
          !ticket.reportedToRoblox &&
          // oxlint-disable-next-line typescript/no-deprecated -- migrated to `hidden` in CSGO-2972 follow-up PR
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
      const previous = queryClient.getQueryData<TranslationResult>(queryKey) ?? currentSession;
      const creatorTicketIds = currentSession.ticketIds.filter(
        (id) =>
          sources[id] &&
          !previous.titles[id] &&
          !previous.notTranslatableIds.includes(id) &&
          !previous.failedIds.includes(id),
      );
      if (creatorTicketIds.length === 0) {
        return {
          titles: previous.titles,
          notTranslatableIds: previous.notTranslatableIds,
          failedIds: previous.failedIds,
          complete: true,
        };
      }
      const response =
        await creatorCommunicationApi.v1beta1CreatorCommunicationApiCreatorTicketsTranslateTitlesPost(
          {
            v1beta1CreatorCommunicationApiCreatorTicketsTranslateTitlesPostRequest: {
              universeId,
              creatorTicketIds,
            },
          },
          { signal },
        );
      const titles = { ...previous.titles };
      const notTranslatableIds = new Set(previous.notTranslatableIds);
      const failedIds = new Set(previous.failedIds);
      for (const id of creatorTicketIds) {
        const title = response.translatedTitleByTicketId?.[id];
        if (title?.trim()) {
          titles[id] = title;
        } else if (response.notTranslatableTicketIds?.includes(id)) {
          notTranslatableIds.add(id);
        } else if (response.failedTicketIds?.includes(id)) {
          failedIds.add(id);
        }
      }
      return {
        titles,
        notTranslatableIds: [...notTranslatableIds],
        failedIds: [...failedIds],
        complete:
          currentSession.ticketIds.every(
            (id) => !sources[id] || titles[id] || notTranslatableIds.has(id) || failedIds.has(id),
          ) || requestCount.current >= TICKET_TRANSLATION_MAX_REQUESTS,
      };
    },
    enabled: Boolean(currentSession && !currentSession.stopped),
    refetchInterval: ({ state }) =>
      state.status === 'error' ||
      state.data?.complete ||
      !currentSession?.ticketIds.some(
        (id) =>
          sources[id] &&
          !state.data?.titles[id] &&
          !state.data?.notTranslatableIds.includes(id) &&
          !state.data?.failedIds.includes(id),
      ) ||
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
  const notTranslatableIds = currentSession
    ? (query.data?.notTranslatableIds ?? currentSession.notTranslatableIds)
    : undefined;
  const failedIds = currentSession ? query.data?.failedIds : undefined;
  const hasUntranslatedTitles = Boolean(
    currentSession?.ticketIds.some((id) => sources[id] && !titles[id] && !originalIds.includes(id)),
  );
  const hasPendingTitles = Boolean(
    currentSession?.ticketIds.some(
      (id) =>
        sources[id] &&
        !titles[id] &&
        !originalIds.includes(id) &&
        !notTranslatableIds?.includes(id) &&
        !failedIds?.includes(id),
    ),
  );
  const isTranslating = Boolean(
    currentSession &&
    !currentSession.stopped &&
    !query.isError &&
    !query.data?.complete &&
    hasPendingTitles,
  );
  const isError = hasUntranslatedTitles && !isTranslating && !accessDenied;
  const isUnavailableOnly =
    isError &&
    !query.isError &&
    !currentSession?.ticketIds.some(
      (id) =>
        sources[id] &&
        !titles[id] &&
        !originalIds.includes(id) &&
        !notTranslatableIds?.includes(id),
    );

  if (translateAll && accessDenied) {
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
    (ticketIds: string[], isAutomatic = false) => {
      if (!canTranslate || isTranslating || ticketIds.length === 0) {
        return;
      }
      requestCount.current = 0;
      setSession((previous) => ({
        scope,
        id: (previous?.id ?? 0) + 1,
        ticketIds,
        titles,
        notTranslatableIds: notTranslatableIds ?? [],
        failedIds: [],
        startedAt: Date.now(),
        stopped: false,
        isAutomatic,
      }));
    },
    [canTranslate, isTranslating, scope, titles, notTranslatableIds],
  );
  const toggleTicket = useCallback(
    (ticketId: string) => {
      if (!canTranslate || !sources[ticketId]) {
        return;
      }
      const showTranslation = !titles[ticketId] || originalIds.includes(ticketId);
      if (!showTranslation) {
        if (!isAccountPreference) {
          setSavedTranslateAll(false);
        }
        setTranslateAll(false);
      }
      setTicketSelections({
        ...(isAccountPreference
          ? {}
          : Object.fromEntries(Object.keys(titles).map((id) => [id, !originalIds.includes(id)]))),
        [ticketId]: showTranslation,
      });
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
    [
      canTranslate,
      sources,
      titles,
      originalIds,
      startTranslation,
      isAccountPreference,
      setSavedTranslateAll,
      setTicketSelections,
    ],
  );
  const latestToggleAll = useRef<(checked: boolean, save?: boolean) => void>(undefined);
  const toggleAll = useCallback(
    (checked: boolean, save = true) => {
      if (!canTranslate) {
        return;
      }
      if (save) {
        setSavedTranslateAll(checked, (saved) => {
          latestToggleAll.current?.(saved, false);
          onPreferenceSaveError?.();
        });
      }
      clearTicketSelections();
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
      clearTicketSelections,
      onPreferenceSaveError,
    ],
  );
  useEffect(() => {
    latestToggleAll.current = toggleAll;
  }, [toggleAll]);
  useEffect(() => {
    if (!canTranslate || isPreferenceLoading || currentSession) {
      return;
    }
    if (savedTranslateAll) {
      const ticketIds = Object.keys(sources).filter(
        (id) => !isAccountPreference || ticketSelections[id] !== false,
      );
      // oxlint-disable-next-line react/set-state-in-effect -- restore the saved preference with one bounded session
      setTranslateAll(ticketIds.length === Object.keys(sources).length);
      if (!isAccountPreference) {
        clearTicketSelections();
      }
      startTranslation(ticketIds, true);
    } else {
      const selectedIds = Object.keys(sources).filter((id) => ticketSelections[id]);
      if (selectedIds.length > 0) {
        startTranslation(selectedIds, true);
      }
    }
  }, [
    canTranslate,
    isPreferenceLoading,
    isAccountPreference,
    currentSession,
    savedTranslateAll,
    sources,
    ticketSelections,
    clearTicketSelections,
    startTranslation,
  ]);

  const getTitle = (ticketId: string) =>
    !sources[ticketId] || originalIds.includes(ticketId) ? undefined : titles[ticketId];
  const isPending = (ticketId: string) =>
    isTranslating &&
    !!sources[ticketId] &&
    !!currentSession?.ticketIds.includes(ticketId) &&
    !titles[ticketId] &&
    !notTranslatableIds?.includes(ticketId) &&
    !failedIds?.includes(ticketId) &&
    !originalIds.includes(ticketId);

  return {
    canTranslate,
    translateAll,
    isTranslating,
    isError,
    isUnavailableOnly,
    errorSessionKey:
      isError && (!isUnavailableOnly || !currentSession?.isAutomatic)
        ? hashKey(queryKey)
        : undefined,
    toggleTicket,
    toggleAll,
    getTitle,
    isPending,
    canTranslateTicket: (id: string) => canTranslate && !!sources[id],
    isTicketDisabled: (id: string) =>
      Boolean(notTranslatableIds?.includes(id)) || (isTranslating && !titles[id]),
  };
};

export default useTicketTitleTranslations;
