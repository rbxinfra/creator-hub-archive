import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useRouter } from 'next/router';
import { downloadBlob } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import {
  Alert,
  Icon,
  ProgressCircle,
  Snackbar,
  Tabs,
  TabsList,
  TabsTrigger,
  Toggle,
} from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import { useDebounce } from '@rbx/react-utilities';
import { useMediaQuery, type TTheme } from '@rbx/ui';
import {
  enablePlayerSupport,
  enablePlayerSupportSpamManagement,
  enablePlayerSupportTicketTranslation,
} from '@generated/flags/creatorGameops';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import useLocale from '@modules/charts-generic/context/useLocale';
import GenericTablePagination from '@modules/charts-generic/tables/GenericTablePagination';
import {
  CreatorTicketSpamFilter,
  CreatorTicketUpdateTimeSortOrder,
  TicketStatus,
  type CreatorTicketSummary,
} from '@modules/clients/creatorCommunication';
import { getResponseFromError } from '@modules/clients/utils';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import LoadError from '@modules/miscellaneous/error/LoadError';
import useQueryParams from '@modules/miscellaneous/hooks/useQueryParams';
import useSnackbarAlert from '@modules/miscellaneous/hooks/useSnackbarAlert';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  TableSelectionProvider,
  useTableSelectionStoreInstance,
} from '@modules/monetization-shared/table-selection/context';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import {
  isPlayerSupportCategoryFilter,
  isPlayerSupportDateFilter,
  isPlayerSupportViewFilter,
  PLAYER_SUPPORT_SEARCH_DEBOUNCE_DELAY_MS,
  PLAYER_SUPPORT_TAB_EMPTY_STATE_TRANSLATION_KEYS,
  PLAYER_SUPPORT_VIEW_FILTER_VALUES,
  PlayerSupportCategoryFilter,
  PlayerSupportDateFilter,
  PlayerSupportTab,
  PlayerSupportViewFilter,
} from '../constants/ticketFilters';
import usePlayerSupportExportMutation from '../hooks/usePlayerSupportExportMutation';
import usePlayerSupportTicketsQuery from '../hooks/usePlayerSupportTicketsQuery';
import useTicketTitleTranslations from '../hooks/useTicketTitleTranslations';
import {
  ARCHIVE_TOAST_CLASS,
  ARCHIVE_TOAST_LIFETIME_MS,
  getArchiveToastMessage,
} from '../utils/archiveToast';
import {
  generatePlayerSupportCsv,
  getPlayerSupportExportFilename,
} from '../utils/playerSupportCsv';
import {
  formatDateParam,
  getUpdatedTimeRange,
  parseDateParam,
} from '../utils/playerSupportDateRange';
import type { PlayerSupportSpamChange } from '../utils/spamTicketCache';
import {
  clearPendingSpamChangeToast,
  getPendingSpamChangeToast,
  getSpamChangeMessage,
} from '../utils/spamToast';
import { getSelectedTicketIds, getTicketId, isTicketSelectable } from '../utils/ticketSelection';
import PlayerSupportBulkActions from './PlayerSupportBulkActions';
import PlayerSupportExportMenu, {
  PlayerSupportExportScope,
  type PlayerSupportExportResult,
} from './PlayerSupportExportMenu';
import PlayerSupportLegacyTicketDeletionAlert from './PlayerSupportLegacyTicketDeletionAlert';
import PlayerSupportTable from './PlayerSupportTable';
import PlayerSupportToolbar from './PlayerSupportToolbar';

const QUERY_PARAM_KEYS = [
  'pageToken',
  'pageSize',
  'status',
  'query',
  'view',
  'category',
  'sortOrder',
  'dateRange',
  'startDate',
  'endDate',
] as const;
const DEFAULT_PAGE_SIZE = 20;
const PAGE_SIZE_OPTIONS = [10, 20, 50];

let selectedTicketIdsToRestore = new Set<string>();

const clearSelectedTicketIdsToRestore = () => {
  selectedTicketIdsToRestore = new Set();
};

const TAB_LOG_NAMES: Record<PlayerSupportTab, string> = {
  [PlayerSupportTab.NeedsAction]: 'needsAction',
  [PlayerSupportTab.Archived]: 'archived',
  [PlayerSupportTab.Spam]: 'spam',
};

const getPrevTokensStorageKey = (universeId: number, tab: PlayerSupportTab) =>
  `playerSupport:prevTokens:${universeId}:${tab}`;

const readPrevTokens = (universeId: number, tab: PlayerSupportTab): string[] => {
  try {
    const raw = sessionStorage.getItem(getPrevTokensStorageKey(universeId, tab));
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.every((t): t is string => typeof t === 'string') ? parsed : [];
  } catch {
    return [];
  }
};

const writePrevTokens = (universeId: number, tab: PlayerSupportTab, tokens: string[]) => {
  try {
    const key = getPrevTokensStorageKey(universeId, tab);
    if (tokens.length === 0) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, JSON.stringify(tokens));
    }
  } catch {
    // sessionStorage may be unavailable (e.g. private browsing quota exceeded)
  }
};

const getNextActionToastId = (previous?: { id: number }) => (previous?.id ?? 0) + 1;

const PlayerSupportPage: React.FunctionComponent = () => {
  const localization = useTranslation();
  const { translate } = localization;
  const { tPendingTranslation } = useTranslationWrapper(localization);
  const showSnackbarMessage = useSnackbarAlert();
  const { user } = useAuthentication();
  const { ready: translationFlagReady, value: isTranslationEnabled } = useFlag(
    enablePlayerSupportTicketTranslation,
  );
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const { value: isSearchAndFiltersEnabled } = useFlag(enablePlayerSupport, { universeId });
  const { value: isSpamManagementEnabled } = useFlag(enablePlayerSupportSpamManagement);
  const isMobile = useMediaQuery((theme: TTheme) => theme.breakpoints.down('Medium'));
  const locale = useLocale();
  const router = useRouter();
  const { mutateAsync: exportTickets, isPending: isExporting } = usePlayerSupportExportMutation();

  const [queryParams, setQueryParams] = useQueryParams(QUERY_PARAM_KEYS, {
    scroll: false,
  });

  const pageToken = typeof queryParams.pageToken === 'string' ? queryParams.pageToken : undefined;
  const requestedPageSize = Number(queryParams.pageSize);
  const pageSize = PAGE_SIZE_OPTIONS.includes(requestedPageSize)
    ? requestedPageSize
    : DEFAULT_PAGE_SIZE;
  let selectedTab: PlayerSupportTab = PlayerSupportTab.NeedsAction;
  if (queryParams.status === PlayerSupportTab.Archived) {
    selectedTab = PlayerSupportTab.Archived;
  } else if (isSpamManagementEnabled === true && queryParams.status === PlayerSupportTab.Spam) {
    selectedTab = PlayerSupportTab.Spam;
  }
  const isSpamTab = selectedTab === PlayerSupportTab.Spam;
  const selectedStatus =
    selectedTab === PlayerSupportTab.Archived ? TicketStatus.Archived : TicketStatus.NeedsAction;
  // Archived lists every archived ticket, spam included, because the spam tab only shows
  // tickets that still need action.
  let spamFilter: CreatorTicketSpamFilter | undefined;
  if (isSpamManagementEnabled === true && selectedTab !== PlayerSupportTab.Archived) {
    spamFilter = isSpamTab ? CreatorTicketSpamFilter.PotentialSpam : CreatorTicketSpamFilter.Normal;
  }
  const query =
    isSearchAndFiltersEnabled && typeof queryParams.query === 'string' ? queryParams.query : '';
  const selectedView =
    isSearchAndFiltersEnabled && isPlayerSupportViewFilter(queryParams.view)
      ? queryParams.view
      : PlayerSupportViewFilter.All;
  const selectedCategory =
    isSearchAndFiltersEnabled && isPlayerSupportCategoryFilter(queryParams.category)
      ? queryParams.category
      : PlayerSupportCategoryFilter.All;
  const updateTimeSortOrder =
    queryParams.sortOrder === CreatorTicketUpdateTimeSortOrder.Asc
      ? CreatorTicketUpdateTimeSortOrder.Asc
      : CreatorTicketUpdateTimeSortOrder.Desc;
  const [actionToast, setActionToast] = useState<
    | {
        id: number;
        message: string;
        isInfo?: boolean;
      }
    | undefined
  >(() => {
    const pendingSpamChange = getPendingSpamChangeToast();
    return pendingSpamChange === undefined
      ? undefined
      : {
          id: getNextActionToastId(),
          message: getSpamChangeMessage(translate, pendingSpamChange, 1),
        };
  });
  const [searchState, setSearchState] = useState(() => ({
    externalValue: query,
    inputValue: query,
  }));
  if (query !== searchState.externalValue) {
    setSearchState({ externalValue: query, inputValue: query });
  }
  const search = searchState.inputValue;
  const normalizedSearch = search.trim();
  const debouncedQuery = useDebounce(normalizedSearch, PLAYER_SUPPORT_SEARCH_DEBOUNCE_DELAY_MS);
  const isSearchPending = normalizedSearch !== debouncedQuery;
  const readFilter = PLAYER_SUPPORT_VIEW_FILTER_VALUES[selectedView];
  const categoryFilter =
    selectedCategory === PlayerSupportCategoryFilter.All ? undefined : selectedCategory;
  const customStartDate = parseDateParam(queryParams.startDate);
  const customEndDate = parseDateParam(queryParams.endDate);
  const requestedDateFilter =
    isSearchAndFiltersEnabled && isPlayerSupportDateFilter(queryParams.dateRange)
      ? queryParams.dateRange
      : PlayerSupportDateFilter.AllTime;
  // A Custom selection without a usable pair of dates in the URL would bound
  // nothing, so fall back to the unbounded option rather than show an empty range.
  const selectedDateFilter =
    requestedDateFilter === PlayerSupportDateFilter.Custom && (!customStartDate || !customEndDate)
      ? PlayerSupportDateFilter.AllTime
      : requestedDateFilter;
  // Rolling presets resolve against "now" but snap to day boundaries, so the
  // bounds only change at local midnight rather than on every render.
  const { startTime, endTime } = getUpdatedTimeRange(
    selectedDateFilter,
    customStartDate,
    customEndDate,
  );
  const hasActiveFilters =
    normalizedSearch.length > 0 ||
    selectedView !== PlayerSupportViewFilter.All ||
    selectedCategory !== PlayerSupportCategoryFilter.All ||
    selectedDateFilter !== PlayerSupportDateFilter.AllTime;

  // Scopes the selection and the card layout's selection mode to the rows they were made
  // on, so neither survives a new query, page, or layout.
  const ticketPageKey = `${isMobile ? 'mobile' : 'desktop'}:${isSearchAndFiltersEnabled ? 'bulk' : 'basic'}:${selectedTab}:${pageToken ?? ''}:${pageSize}:${debouncedQuery}:${selectedView}:${selectedCategory}:${startTime ?? ''}:${endTime ?? ''}:${updateTimeSortOrder}`;
  const [selectionModePageKey, setSelectionModePageKey] = useState<string | undefined>(undefined);
  const isMobileSelectionMode = selectionModePageKey === ticketPageKey;

  const [prevTokens, setPrevTokens] = useState<string[]>(() =>
    readPrevTokens(universeId, selectedTab),
  );

  // Keep prevTokens in sync with the URL across browser back/forward and hard refreshes.
  // On hard refresh, universeId starts as 0 so useState reads the wrong sessionStorage key;
  // this effect re-reads once the real universeId is available.
  // Read the current length via a ref so this only re-runs for URL-driven inputs; otherwise
  // explicit next/prev clicks would race with the router (router.query updates async) and
  // wrongly rewind prevTokens before the URL catches up.
  const prevTokensRef = useRef(prevTokens);
  // oxlint-disable-next-line react/refs -- intentional render-time ref sync so the effect below can read the latest prevTokens without listing it as a dependency (see comment above re: router race)
  prevTokensRef.current = prevTokens;
  useEffect(() => {
    const storedTokens = readPrevTokens(universeId, selectedTab);
    const currentLength = prevTokensRef.current.length;
    if (!pageToken) {
      if (currentLength > 0) {
        setPrevTokens([]);
        writePrevTokens(universeId, selectedTab, []);
      }
      return;
    }
    const idx = storedTokens.indexOf(pageToken);
    if (idx !== -1) {
      const corrected = storedTokens.slice(0, idx);
      if (corrected.length !== currentLength) {
        setPrevTokens(corrected);
        writePrevTokens(universeId, selectedTab, corrected);
      }
    } else if (storedTokens.length !== currentLength) {
      setPrevTokens(storedTokens);
    }
  }, [pageToken, universeId, selectedTab]);

  // Log a single page-view event once the experience id is available, regardless of
  // how the user arrived (left nav, direct link, in-app navigation).
  const hasLoggedPageViewRef = useRef(false);
  useEffect(() => {
    if (universeId > 0 && !hasLoggedPageViewRef.current) {
      hasLoggedPageViewRef.current = true;
      unifiedLoggerClient.logImpressionEvent({
        eventName: 'playerSupport.pageView',
        parameters: {
          universeId: String(universeId),
        },
      });
    }
  }, [universeId]);

  const { data, isPending, isPlaceholderData, error, refetch } = usePlayerSupportTicketsQuery({
    universeId,
    status: selectedStatus,
    query: debouncedQuery || undefined,
    readFilter,
    category: categoryFilter,
    startTime,
    endTime,
    pageToken,
    pageSize,
    updateTimeSortOrder,
    spamFilter,
    shouldKeepPreviousData: true,
  });

  const isNotFoundError = getResponseFromError(error)?.status === 404;

  const ticketSummaries = data?.creatorTicketSummaries;
  const tickets = useMemo(() => ticketSummaries ?? [], [ticketSummaries]);
  const showPreferenceSaveError = useCallback(() => {
    showSnackbarMessage(
      'error',
      localization.translateWithNamespace(
        TranslationNamespace.Preferences,
        'Description.SetPreferenceFailed',
      ),
    );
  }, [localization, showSnackbarMessage]);
  const translation = useTicketTitleTranslations({
    tickets,
    universeId,
    creatorId: user?.id == null ? '' : String(user.id),
    locale,
    pageKey: ticketPageKey,
    enabled:
      translationFlagReady &&
      isTranslationEnabled &&
      !isPlaceholderData &&
      !error &&
      !isSearchPending,
    onPreferenceSaveError: showPreferenceSaveError,
  });
  const { errorSessionKey, isUnavailableOnly } = translation;
  const notifiedTranslationError = useRef<string | undefined>(undefined);
  const translationFailureMessage = tPendingTranslation(
    'Some tickets couldn’t be translated. Their original text is shown.',
    'One notification after a ticket title translation batch has unavailable or failed results',
    translationKey('Message.TicketTranslationIncomplete', TranslationNamespace.PlayerFeedback),
  );
  useEffect(() => {
    if (!errorSessionKey) {
      notifiedTranslationError.current = undefined;
      return;
    }
    if (notifiedTranslationError.current !== errorSessionKey) {
      notifiedTranslationError.current = errorSessionKey;
      if (isUnavailableOnly) {
        // oxlint-disable-next-line react/set-state-in-effect -- notify once when the translation batch completes
        setActionToast((previous) => ({
          id: getNextActionToastId(previous),
          message: translationFailureMessage,
          isInfo: true,
        }));
      } else {
        showSnackbarMessage('error', translationFailureMessage, 'filled', {
          vertical: 'bottom',
          horizontal: 'center',
        });
      }
    }
  }, [errorSessionKey, isUnavailableOnly, showSnackbarMessage, translationFailureMessage]);
  const currentPageTicketIds = useMemo(
    () => tickets.flatMap(({ creatorTicketId }) => (creatorTicketId ? [creatorTicketId] : [])),
    [tickets],
  );
  const nextPageToken = data?.nextPageToken;
  // Older service builds omit the total, which reads as an empty result set.
  const totalMatchedCount = data?.totalMatchedCount ?? 0;

  // Owned above both the toolbar and the table so the bulk actions can take the filters'
  // place rather than pushing the rows down from inside the table.
  const selectionStore = useTableSelectionStoreInstance<string, CreatorTicketSummary>(
    { identifier: getTicketId, selectable: isTicketSelectable },
    { currentPage: tickets, items: tickets, mode: 'page' },
  );
  const selectionSnapshot = useSyncExternalStore(
    selectionStore.subscribe,
    selectionStore.getSnapshot,
  );
  const selectedTicketIds = useMemo(
    () => getSelectedTicketIds(selectionSnapshot.data.items, selectionSnapshot.selectedMap),
    [selectionSnapshot],
  );
  const isSelectionMode =
    Boolean(isSearchAndFiltersEnabled) &&
    (isMobile ? isMobileSelectionMode : selectedTicketIds.length > 0);

  useEffect(() => {
    selectionStore.reset();
  }, [selectionStore, ticketPageKey]);

  const restoredPageKeyRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (tickets.length === 0 || restoredPageKeyRef.current === ticketPageKey) {
      return;
    }
    restoredPageKeyRef.current = ticketPageKey;
    tickets.forEach((ticket) => {
      if (ticket.creatorTicketId && selectedTicketIdsToRestore.has(ticket.creatorTicketId)) {
        selectionStore.toggleItem(ticket, true);
      }
    });
  }, [tickets, selectionStore, ticketPageKey]);

  // ES can return a nextPageToken even when the following page has no results.
  // Prefetch that page and only enable forward pagination when it has results.
  const { data: nextPageData } = usePlayerSupportTicketsQuery({
    universeId,
    status: selectedStatus,
    query: debouncedQuery || undefined,
    readFilter,
    category: categoryFilter,
    startTime,
    endTime,
    pageToken: nextPageToken,
    pageSize,
    updateTimeSortOrder,
    spamFilter,
    enabled: !!nextPageToken && !isPlaceholderData,
  });

  const hasNextPage = !!nextPageToken && (nextPageData?.creatorTicketSummaries ?? []).length > 0;

  const resetPagination = useCallback(() => {
    clearSelectedTicketIdsToRestore();
    writePrevTokens(universeId, selectedTab, []);
    setPrevTokens([]);
  }, [selectedTab, universeId]);

  const handleSortOrderChange = useCallback(() => {
    resetPagination();
    setQueryParams(
      {
        sortOrder:
          updateTimeSortOrder === CreatorTicketUpdateTimeSortOrder.Asc
            ? CreatorTicketUpdateTimeSortOrder.Desc
            : CreatorTicketUpdateTimeSortOrder.Asc,
        pageToken: null,
      },
      { skipHistory: true },
    );
  }, [resetPagination, setQueryParams, updateTimeSortOrder]);

  const handleNextPage = useCallback(() => {
    if (!nextPageToken) {
      return;
    }
    clearSelectedTicketIdsToRestore();
    setPrevTokens((prev) => {
      const next = [...prev, pageToken ?? ''];
      writePrevTokens(universeId, selectedTab, next);
      return next;
    });
    setQueryParams({ pageToken: nextPageToken });
  }, [nextPageToken, pageToken, setQueryParams, universeId, selectedTab]);

  const handlePrevPage = useCallback(() => {
    clearSelectedTicketIdsToRestore();
    setPrevTokens((prev) => {
      const next = [...prev];
      const token = next.pop();
      writePrevTokens(universeId, selectedTab, next);
      const prevPageToken = token === undefined || token === '' ? null : token;
      setQueryParams({ pageToken: prevPageToken });
      return next;
    });
  }, [setQueryParams, universeId, selectedTab]);

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchState((current) => ({ ...current, inputValue: value }));
      resetPagination();
      setQueryParams(
        {
          query: value.trim().length > 0 ? value : null,
          pageToken: null,
        },
        { skipHistory: true },
      );
    },
    [resetPagination, setQueryParams],
  );

  const handleDateFilterChange = useCallback(
    (value: PlayerSupportDateFilter, startDate?: Date, endDate?: Date) => {
      const isCustom = value === PlayerSupportDateFilter.Custom;
      resetPagination();
      setQueryParams(
        {
          dateRange: value === PlayerSupportDateFilter.AllTime ? null : value,
          startDate: isCustom && startDate ? formatDateParam(startDate) : null,
          endDate: isCustom && endDate ? formatDateParam(endDate) : null,
          pageToken: null,
        },
        { skipHistory: true },
      );
    },
    [resetPagination, setQueryParams],
  );

  const handleViewChange = useCallback(
    (value: typeof selectedView) => {
      resetPagination();
      setQueryParams(
        {
          view: value === PlayerSupportViewFilter.All ? null : value,
          pageToken: null,
        },
        { skipHistory: true },
      );
    },
    [resetPagination, setQueryParams],
  );

  const handleCategoryChange = useCallback(
    (value: typeof selectedCategory) => {
      resetPagination();
      setQueryParams(
        {
          category: value === PlayerSupportCategoryFilter.All ? null : value,
          pageToken: null,
        },
        { skipHistory: true },
      );
    },
    [resetPagination, setQueryParams],
  );

  const handleClearFilters = useCallback(() => {
    setSearchState((current) => ({ ...current, inputValue: '' }));
    resetPagination();
    setQueryParams(
      {
        query: null,
        view: null,
        category: null,
        dateRange: null,
        startDate: null,
        endDate: null,
        pageToken: null,
      },
      { skipHistory: true },
    );
  }, [resetPagination, setQueryParams]);

  const handleTabChange = useCallback(
    (tab: PlayerSupportTab) => {
      unifiedLoggerClient.logClickEvent({
        eventName: 'playerSupport.tabSwitch',
        parameters: {
          universeId: String(universeId),
          tab: TAB_LOG_NAMES[tab],
        },
      });
      resetPagination();
      setQueryParams({ status: tab, pageToken: null });
    },
    [resetPagination, setQueryParams, universeId],
  );

  const handleTabValueChange = useCallback(
    (value: string) => {
      handleTabChange(
        Object.values(PlayerSupportTab).find((tab) => tab === value) ??
          PlayerSupportTab.NeedsAction,
      );
    },
    [handleTabChange],
  );

  const handlePageSizeChange = useCallback(
    (newPageSize: number) => {
      resetPagination();
      setQueryParams({ pageSize: newPageSize, pageToken: null }, { skipHistory: true });
    },
    [resetPagination, setQueryParams],
  );

  const handleTicketClick = useCallback(
    (ticketId: string, ticketCategory?: string) => {
      selectedTicketIdsToRestore = new Set(selectedTicketIds);
      unifiedLoggerClient.logClickEvent({
        eventName: 'playerSupport.openTicket',
        parameters: {
          universeId: String(universeId),
          ticketId,
          ticketCategory: ticketCategory ?? '',
          status: TAB_LOG_NAMES[selectedTab],
          isMobile: String(isMobile),
        },
      });
      const pathUniverseId = typeof router.query.id === 'string' ? router.query.id : '';
      void router.push(
        `/dashboard/creations/experiences/${pathUniverseId}/player-support/${ticketId}`,
      );
    },
    [router, universeId, selectedTab, isMobile, selectedTicketIds],
  );

  // Exporting mid-debounce would send a query the visible rows don't reflect yet.
  const canExport =
    universeId > 0 &&
    currentPageTicketIds.length > 0 &&
    !isSearchPending &&
    !isPlaceholderData &&
    error === null;

  const handleExport = useCallback(
    async (scope: PlayerSupportExportScope): Promise<PlayerSupportExportResult> => {
      const exportsAllMatches = scope === PlayerSupportExportScope.All;
      const creatorTicketIds =
        scope === PlayerSupportExportScope.Selected ? selectedTicketIds : currentPageTicketIds;
      const response = await exportTickets({
        universeId,
        creatorTicketIds: exportsAllMatches ? undefined : creatorTicketIds,
        query: exportsAllMatches ? debouncedQuery || undefined : undefined,
        readFilter: exportsAllMatches ? readFilter : undefined,
        categories:
          exportsAllMatches && categoryFilter !== undefined ? [categoryFilter] : undefined,
        statuses: exportsAllMatches ? [selectedStatus] : undefined,
        startTime: exportsAllMatches ? startTime : undefined,
        endTime: exportsAllMatches ? endTime : undefined,
        spamFilter: exportsAllMatches ? spamFilter : undefined,
      });
      const csv = generatePlayerSupportCsv(response.rows ?? []);
      const exportBlob = new Blob([new TextEncoder().encode(csv)], {
        type: 'text/csv;charset=utf-8',
      });
      downloadBlob(exportBlob, getPlayerSupportExportFilename(universeId));

      return { truncated: response.truncated === true };
    },
    [
      categoryFilter,
      currentPageTicketIds,
      debouncedQuery,
      endTime,
      exportTickets,
      readFilter,
      selectedStatus,
      selectedTicketIds,
      spamFilter,
      startTime,
      universeId,
    ],
  );

  const handleEnterSelectionMode = useCallback(() => {
    setSelectionModePageKey(ticketPageKey);
  }, [ticketPageKey]);

  const handleExitSelectionMode = useCallback(() => {
    setSelectionModePageKey(undefined);
  }, []);

  // The card layout hosts both itself: the export sits beside its `Select` button, and
  // the bulk actions pin to the viewport, leaving the toolbar row nothing to hold.
  const exportMenu = (
    <PlayerSupportExportMenu
      selectedCount={selectedTicketIds.length}
      currentPageCount={currentPageTicketIds.length}
      allCount={totalMatchedCount}
      hasActiveFilters={hasActiveFilters}
      isDisabled={!canExport || isExporting}
      onExport={handleExport}
    />
  );
  const translationToggle =
    translationFlagReady && isTranslationEnabled ? (
      <Toggle
        size='Small'
        placement='Start'
        label={tPendingTranslation(
          'Translate all',
          'Translate the support request titles on the current page',
          translationKey('Action.TranslateAll', TranslationNamespace.PlayerFeedback),
        )}
        isChecked={translation.translateAll}
        isDisabled={
          !translation.canTranslate || (!translation.translateAll && translation.isTranslating)
        }
        onCheckedChange={translation.toggleAll}
      />
    ) : undefined;
  const trailingActions = (
    <div className='items-center gap-medium flex'>
      {translationToggle}
      {isSearchAndFiltersEnabled && exportMenu}
    </div>
  );
  const showActionToast = useCallback((message: string) => {
    setActionToast((previous) => ({ id: getNextActionToastId(previous), message }));
  }, []);
  const showArchiveToast = useCallback(
    (count: number) => showActionToast(getArchiveToastMessage(translate, count)),
    [showActionToast, translate],
  );
  const showSpamChangeToast = useCallback(
    (change: PlayerSupportSpamChange, count: number) =>
      showActionToast(getSpamChangeMessage(translate, change, count)),
    [showActionToast, translate],
  );
  useEffect(() => {
    clearPendingSpamChangeToast();
  }, []);
  const handleTicketArchived = useCallback(() => showArchiveToast(1), [showArchiveToast]);
  const handleTicketSpamChange = useCallback(
    (change: PlayerSupportSpamChange) => showSpamChangeToast(change, 1),
    [showSpamChangeToast],
  );
  const handleActionToastClose = useCallback(() => setActionToast(undefined), []);
  const bulkActions = (
    <PlayerSupportBulkActions
      universeId={universeId}
      selectedStatus={selectedStatus}
      isSpamTab={isSpamTab}
      isMobile={isMobile}
      onExitSelectionMode={handleExitSelectionMode}
      onArchived={showArchiveToast}
      onSpamChange={showSpamChangeToast}
    />
  );
  const actionConfirmationToast =
    actionToast !== undefined ? (
      <Snackbar
        key={actionToast.id}
        title={actionToast.message}
        icon={actionToast.isInfo ? 'icon-regular-circle-i' : undefined}
        className={actionToast.isInfo ? '[&_.text-truncate-end]:text-wrap' : ARCHIVE_TOAST_CLASS}
        closeIconAriaLabel={
          actionToast.isInfo
            ? localization.translateWithNamespace(TranslationNamespace.Controls, 'Action.Close')
            : undefined
        }
        shouldAutoDismiss
        autoDismissDurationMs={ARCHIVE_TOAST_LIFETIME_MS}
        onClose={handleActionToastClose}
      />
    ) : null;

  const noRequestsFoundTitle = translate('Description.PlayerSupport.NoFilteredSupportRequests');
  const noRequestsFoundDescription = translate(
    'Description.PlayerSupport.NoFilteredSupportRequestsDesc',
  );
  const emptyStateKeys = PLAYER_SUPPORT_TAB_EMPTY_STATE_TRANSLATION_KEYS[selectedTab];
  const emptyStateTitle = hasActiveFilters ? noRequestsFoundTitle : translate(emptyStateKeys.title);
  const emptyStateDescription = hasActiveFilters
    ? noRequestsFoundDescription
    : translate(emptyStateKeys.description);

  return (
    <>
      {isPending && (
        <div className='justify-center padding-xlarge margin-top-large flex'>
          <ProgressCircle
            variant='Indeterminate'
            size='Medium'
            ariaLabel={translate('Label.AriaLabel.LoadingTickets')}
          />
        </div>
      )}
      {!isPending && isNotFoundError && (
        <div className='items-center padding-xlarge margin-top-large gap-medium flex flex-col'>
          <div className='padding-bottom-large'>
            <div className='relative items-center justify-center size-2500 flex'>
              <div className='absolute opacity-[0.16] size-2500 stroke-standard [border-color:var(--color-content-emphasis)] [border-radius:5px] [transform:rotate(-15deg)]' />
              <Icon name='icon-regular-envelope' className='content-emphasis !size-1800' />
            </div>
          </div>
          <div className='items-center text-align-x-center gap-small flex flex-col'>
            <span className='content-emphasis text-heading-small'>
              {translate('Description.PlayerSupport.NoSupportRequests')}
            </span>
            <span className='content-default text-body-medium'>
              {translate('Description.PlayerSupport.NoSupportRequestsDescription')}
            </span>
          </div>
        </div>
      )}
      {!isPending && !isNotFoundError && (
        <TableSelectionProvider store={selectionStore}>
          <div className='flex flex-col'>
            <PlayerSupportLegacyTicketDeletionAlert className='margin-bottom-medium' />
            <div className='width-full [box-shadow:inset_0_calc(-1*var(--stroke-thick))_0_var(--color-stroke-muted)]'>
              <Tabs
                value={selectedTab}
                onValueChange={handleTabValueChange}
                variant='Inlined'
                fitBehavior='Fit'>
                <TabsList>
                  <TabsTrigger
                    value={PlayerSupportTab.NeedsAction}
                    className='width-[137px] !padding-y-none'>
                    {translate('Label.TicketFilter.SupportRequests')}
                  </TabsTrigger>
                  <TabsTrigger
                    value={PlayerSupportTab.Archived}
                    className='width-[137px] !padding-y-none'>
                    {translate('Label.TicketFilter.ArchivedRequests')}
                  </TabsTrigger>
                  {isSpamManagementEnabled === true && (
                    <TabsTrigger
                      value={PlayerSupportTab.Spam}
                      className='width-[137px] !padding-y-none'>
                      {translate('Label.TicketFilter.MarkedAsSpam')}
                    </TabsTrigger>
                  )}
                </TabsList>
              </Tabs>
            </div>
            {isSpamTab && (
              <Alert
                variant='Feedback'
                severity='Info'
                hasCloseAffordance={false}
                className='margin-top-medium'>
                {translate('Description.PlayerSupport.SpamAutoDelete')}
              </Alert>
            )}
            {isSearchAndFiltersEnabled && (
              <PlayerSupportToolbar
                search={search}
                dateFilter={selectedDateFilter}
                customStartDate={customStartDate}
                customEndDate={customEndDate}
                view={selectedView}
                category={selectedCategory}
                isSelectionMode={isSelectionMode}
                onSearchChange={handleSearchChange}
                onDateFilterChange={handleDateFilterChange}
                onViewChange={handleViewChange}
                onCategoryChange={handleCategoryChange}
                onClearFilters={handleClearFilters}
                bulkActions={isMobile ? undefined : bulkActions}
                trailingActions={isMobile ? undefined : trailingActions}
              />
            )}
            {!isSearchAndFiltersEnabled && !isMobile && translationToggle && (
              <div className='justify-end margin-top-medium flex'>{translationToggle}</div>
            )}
            {isPlaceholderData && (
              <div className='justify-center padding-xlarge margin-top-large flex'>
                <ProgressCircle
                  variant='Indeterminate'
                  size='Medium'
                  ariaLabel={translate('Label.AriaLabel.LoadingTickets')}
                />
              </div>
            )}
            {!isPlaceholderData && error && (
              <LoadError
                onReload={() => {
                  void refetch();
                }}
              />
            )}
            {!isPlaceholderData && !error && tickets.length > 0 ? (
              <>
                <PlayerSupportTable
                  key={ticketPageKey}
                  tickets={tickets}
                  translation={translation}
                  universeId={universeId}
                  locale={locale}
                  isMobile={isMobile}
                  isBulkManagementEnabled={Boolean(isSearchAndFiltersEnabled)}
                  isSelectionMode={isSelectionMode}
                  onTicketClick={handleTicketClick}
                  onEnterSelectionMode={handleEnterSelectionMode}
                  bulkActions={isMobile ? bulkActions : undefined}
                  trailingActions={
                    isMobile && (isSearchAndFiltersEnabled || translationToggle)
                      ? trailingActions
                      : undefined
                  }
                  updateTimeSortOrder={updateTimeSortOrder}
                  onSortOrderChange={handleSortOrderChange}
                  onTicketArchived={handleTicketArchived}
                  onTicketSpamChange={handleTicketSpamChange}
                />
                <table className='width-full'>
                  <tfoot>
                    <tr>
                      <GenericTablePagination
                        page={prevTokens.length}
                        pageSize={pageSize}
                        pageSizeOptions={PAGE_SIZE_OPTIONS}
                        setPageSize={handlePageSizeChange}
                        onNextPage={handleNextPage}
                        onPreviousPage={handlePrevPage}
                        hasNext={hasNextPage}
                        hasPrevious={prevTokens.length > 0}
                      />
                    </tr>
                  </tfoot>
                </table>
              </>
            ) : null}
            {!isPlaceholderData && !error && tickets.length === 0 && (
              <div className='items-center padding-xlarge margin-top-large gap-medium flex flex-col'>
                <div className='padding-bottom-large'>
                  <div className='relative items-center justify-center size-2500 flex'>
                    <div
                      className='absolute size-2500 stroke-standard'
                      style={{
                        transform: 'rotate(-15deg)',
                        borderStyle: 'solid',
                        borderColor: 'var(--color-content-emphasis)',
                        borderRadius: 5,
                        opacity: 0.16,
                      }}
                    />
                    <Icon name='icon-regular-envelope' className='content-emphasis !size-1800' />
                  </div>
                </div>
                <div className='items-center text-align-x-center gap-xsmall flex flex-col'>
                  <span className='content-emphasis text-heading-small'>{emptyStateTitle}</span>
                  <span className='content-default text-body-medium'>{emptyStateDescription}</span>
                </div>
              </div>
            )}
          </div>
        </TableSelectionProvider>
      )}
      {actionConfirmationToast}
    </>
  );
};

export default withTranslation(PlayerSupportPage, [
  TranslationNamespace.PlayerFeedback,
  TranslationNamespace.Preferences,
  // The date range filter sources its preset and picker labels from these two.
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
]);
