/**
 * Why this exists:
 *
 * Creators triage client sessions by narrowing the session browser (date range, exit reason,
 * drawer filters), paging through its table, opening a session, then going back to open the next
 * one. The filters live in the browser's URL, so the browser's Back button keeps them. The "Client
 * sessions" breadcrumb and the left nav don't: the navigation module builds those links from static
 * route paths, with no way for a page to add its own query string. Coming back through either of
 * them dropped the filters, and creators had to set them up again before every session they looked
 * at. The table's page isn't in the URL at all, so every way back, Back included, returned to the
 * first page.
 *
 * Rather than change the shared navigation module, the session browser restores itself. When a
 * creator heads from the browser into one of its sessions, the browser saves the query string, the
 * page and the sort it was showing. When the browser next opens without any filters in its URL, it
 * puts the saved filters back, and when it opens on the filters the page was saved with, it puts
 * the page and the sort back. The sort travels with the page because a page number only points at
 * the same sessions in the order it was counted in. The breadcrumb and left nav links stay exactly
 * as they are.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type { ClientSessionBrowserSort } from '../types/ClientSessionBrowserSort';
import type { DateRangeSelection, SessionFilters } from '../types/Filters';
import {
  clearSessionBrowserReturn,
  readSessionBrowserReturn,
  saveSessionBrowserReturn,
} from '../utils/sessionBrowserReturnStorage';
import {
  hasSessionBrowserFilterParams,
  searchToSessionBrowserFilters,
  sessionBrowserFiltersToSearch,
  syncSessionBrowserFiltersToUrl,
} from '../utils/urlSessionBrowserFilterParams';

/**
 * The zero-based table page the browser was left on, with the query string of the filters it was
 * showing and the sort the page was counted in. A page only means something for the filters and
 * the sort it was saved with.
 */
type SavedPage = {
  readonly page: number;
  readonly search: string;
  readonly sort: ClientSessionBrowserSort | null;
};

/**
 * - `undecided`: the router hasn't read the URL yet, so it isn't known whether the creator arrived
 *   with filters of their own.
 * - `restoring`: saved filters are being written into the URL; the page waits for them.
 * - `settled`: the URL holds the filters the page should show, restored or not.
 */
type SessionBrowserReturn =
  | { readonly status: 'undecided' }
  | {
      readonly status: 'restoring';
      readonly dateRange: DateRangeSelection;
      readonly sessionFilters: SessionFilters;
      readonly savedPage: SavedPage;
    }
  | { readonly status: 'settled'; readonly savedPage: SavedPage | null };

const UNDECIDED: SessionBrowserReturn = { status: 'undecided' };
const SETTLED: SessionBrowserReturn = { status: 'settled', savedPage: null };

/**
 * Where to put the browser back to, if anywhere. The saved query string goes through the same
 * parsing as the URL, so a filter that has since been removed or renamed is dropped instead of
 * reaching the API.
 *
 * Filters already in the URL always win: the creator came back with Back, or followed a link that
 * chose its own filters, and either way the URL says what they want to see.
 */
const readSavedReturn = (universeId: number, hasFilterParams: boolean): SessionBrowserReturn => {
  const saved = readSessionBrowserReturn(universeId);
  if (saved === null) {
    return SETTLED;
  }
  const { dateRange, ...sessionFilters } = searchToSessionBrowserFilters(saved.search);
  const savedPage = {
    page: saved.page,
    search: sessionBrowserFiltersToSearch(dateRange, sessionFilters),
    sort: saved.sort,
  };
  return !hasFilterParams && savedPage.search !== ''
    ? { status: 'restoring', dateRange, sessionFilters, savedPage }
    : { status: 'settled', savedPage };
};

type UseSessionBrowserReturnParams = {
  readonly universeId: number;
  readonly dateRange: DateRangeSelection;
  readonly sessionFilters: SessionFilters;
};

type UseSessionBrowserReturnResult = {
  /**
   * Whether restored filters are still on their way into the URL, so the page can wait rather than
   * query the defaults first.
   */
  readonly isRestoring: boolean;
  /**
   * Zero-based table page to open on: the one the creator left for a session, while the browser
   * shows the filters it was left on, and otherwise the first.
   */
  readonly returnPage: number;
  /**
   * Sort to open on: the one the creator left for a session, while the browser shows the filters it
   * was left on, and otherwise none. It goes with `returnPage`, which was counted in that order.
   */
  readonly returnSort: ClientSessionBrowserSort | null;
  /** Keeps track of the table's page, to save if the creator heads into a session. */
  readonly recordPage: (page: number) => void;
  /** Keeps track of the table's sort, to save if the creator heads into a session. */
  readonly recordSort: (sort: ClientSessionBrowserSort | null) => void;
};

/**
 * Brings the session browser back to the filters and page it was left on when a creator returns
 * from one of its sessions. See the note at the top of this file for why.
 */
const useSessionBrowserReturn = ({
  universeId,
  dateRange,
  sessionFilters,
}: UseSessionBrowserReturnParams): UseSessionBrowserReturnResult => {
  const router = useRouter();
  const hasFilterParams = hasSessionBrowserFilterParams(router.query);
  const search = useMemo(
    () => sessionBrowserFiltersToSearch(dateRange, sessionFilters),
    [dateRange, sessionFilters],
  );
  const [sessionBrowserReturn, setSessionBrowserReturn] = useState<SessionBrowserReturn>(UNDECIDED);

  // Decided during render, before the page shows anything, rather than in an effect. An effect runs
  // after the first render, by which point the page would already have queried the default filters,
  // only to query again once the restored ones landed.
  if (router.isReady && sessionBrowserReturn.status === 'undecided') {
    setSessionBrowserReturn(readSavedReturn(universeId, hasFilterParams));
  } else if (sessionBrowserReturn.status === 'restoring' && hasFilterParams) {
    setSessionBrowserReturn({ status: 'settled', savedPage: sessionBrowserReturn.savedPage });
  }

  // What was saved covers a single return, so it's cleared as soon as this visit decides what to
  // show, whether or not it was used. Otherwise a later, unrelated visit to the browser in the same
  // tab would bring back filters from a session the creator looked at long ago.
  //
  // StrictMode and every router update re-run this effect, so the ref keeps it acting only once.
  // Writing the URL is the one side effect, which is why it happens here rather than in the
  // decision above: render can run more than once for a single commit.
  const hasUsedSavedReturnRef = useRef(false);
  useEffect(() => {
    if (sessionBrowserReturn.status === 'undecided' || hasUsedSavedReturnRef.current) {
      return;
    }
    hasUsedSavedReturnRef.current = true;
    clearSessionBrowserReturn(universeId);
    if (sessionBrowserReturn.status === 'restoring') {
      syncSessionBrowserFiltersToUrl(
        router,
        sessionBrowserReturn.dateRange,
        sessionBrowserReturn.sessionFilters,
      );
    }
  }, [router, sessionBrowserReturn, universeId]);

  const pageRef = useRef(0);
  const recordPage = useCallback((page: number) => {
    pageRef.current = page;
  }, []);
  const sortRef = useRef<ClientSessionBrowserSort | null>(null);
  const recordSort = useCallback((sort: ClientSessionBrowserSort | null) => {
    sortRef.current = sort;
  }, []);

  // Saved only when the creator heads into one of this experience's sessions. That's the trip the
  // breadcrumb and left nav bring them back from. Leaving for any other page saves nothing, so the
  // browser opens on its defaults as usual next time. A session opened in a new tab doesn't change
  // the route here, so it doesn't save either.
  useEffect(() => {
    // Route change URLs include the app's base path, so the session path is matched wherever it
    // sits in the URL. The trailing slash keeps the browser's own shallow filter updates from
    // matching.
    const sessionDetailsPathPrefix = `${dashboard.getClientSessionsUrl(universeId)}/`;
    const handleRouteChangeStart = (url: string) => {
      if (!url.includes(sessionDetailsPathPrefix)) {
        return;
      }
      // A browser on its defaults has nothing to come back to, so nothing is kept for it. Clearing
      // rather than skipping also drops an entry saved for a trip that never happened.
      if (search === '' && pageRef.current === 0 && sortRef.current === null) {
        clearSessionBrowserReturn(universeId);
      } else {
        saveSessionBrowserReturn(universeId, {
          search,
          page: pageRef.current,
          sort: sortRef.current,
        });
      }
    };
    router.events.on('routeChangeStart', handleRouteChangeStart);
    return () => {
      router.events.off('routeChangeStart', handleRouteChangeStart);
    };
  }, [router.events, search, universeId]);

  const restorablePage =
    sessionBrowserReturn.status === 'settled' && sessionBrowserReturn.savedPage?.search === search
      ? sessionBrowserReturn.savedPage
      : null;

  return {
    isRestoring: sessionBrowserReturn.status !== 'settled',
    returnPage: restorablePage?.page ?? 0,
    returnSort: restorablePage?.sort ?? null,
    recordPage,
    recordSort,
  };
};

export default useSessionBrowserReturn;
