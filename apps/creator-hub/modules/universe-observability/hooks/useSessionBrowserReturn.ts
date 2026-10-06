/**
 * Why this exists:
 *
 * Creators triage client sessions by narrowing the session browser (date range, exit reason,
 * drawer filters), opening a session, then going back to open the next one. The filters live in
 * the browser's URL, so the browser's Back button keeps them. The "Client sessions" breadcrumb and
 * the left nav don't: the navigation module builds those links from static route paths, with no
 * way for a page to add its own query string. Coming back through either of them dropped the
 * filters, and creators had to set them up again before every session they looked at.
 *
 * Rather than change the shared navigation module, the session browser restores its own filters.
 * When a creator heads from the browser into one of its sessions, the browser saves the query
 * string it was showing. When the browser next opens without any filters in its URL, it puts the
 * saved ones back. The breadcrumb and left nav links stay exactly as they are.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type { DateRangeSelection, SessionFilters } from '../types/Filters';
import {
  clearSessionBrowserReturnSearch,
  readSessionBrowserReturnSearch,
  saveSessionBrowserReturnSearch,
} from '../utils/sessionBrowserReturnStorage';
import {
  hasSessionBrowserFilterParams,
  searchToSessionBrowserFilters,
  sessionBrowserFiltersToSearch,
  syncSessionBrowserFiltersToUrl,
} from '../utils/urlSessionBrowserFilterParams';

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
    }
  | { readonly status: 'settled' };

const UNDECIDED: SessionBrowserReturn = { status: 'undecided' };
const SETTLED: SessionBrowserReturn = { status: 'settled' };

/**
 * The filters to put back, if any. The saved query string goes through the same parsing as the URL,
 * so a filter that has since been removed or renamed is dropped instead of reaching the API. If
 * nothing survives, the browser was left on its defaults and there's nothing to restore.
 */
const readSavedFilters = (universeId: number): SessionBrowserReturn => {
  const savedSearch = readSessionBrowserReturnSearch(universeId);
  if (!savedSearch) {
    return SETTLED;
  }
  const { dateRange, ...sessionFilters } = searchToSessionBrowserFilters(savedSearch);
  return sessionBrowserFiltersToSearch(dateRange, sessionFilters) === ''
    ? SETTLED
    : { status: 'restoring', dateRange, sessionFilters };
};

type UseSessionBrowserReturnParams = {
  readonly universeId: number;
  readonly dateRange: DateRangeSelection;
  readonly sessionFilters: SessionFilters;
};

/**
 * Brings the session browser back to the filters it was left on when a creator returns from one of
 * its sessions through a link that drops them, such as the "Client sessions" breadcrumb or the left
 * nav. See the note at the top of this file for why.
 *
 * Returns whether the restored filters are still on their way into the URL, so the page can wait
 * rather than query the defaults first.
 */
const useSessionBrowserReturn = ({
  universeId,
  dateRange,
  sessionFilters,
}: UseSessionBrowserReturnParams): boolean => {
  const router = useRouter();
  const hasFilterParams = hasSessionBrowserFilterParams(router.query);
  const [sessionBrowserReturn, setSessionBrowserReturn] = useState<SessionBrowserReturn>(UNDECIDED);

  // Decided during render, before the page shows anything, rather than in an effect. An effect runs
  // after the first render, by which point the page would already have queried the default filters,
  // only to query again once the restored ones landed.
  //
  // Filters already in the URL always win: the creator came back with Back, or followed a link that
  // chose its own filters, and either way the URL says what they want to see.
  if (router.isReady && sessionBrowserReturn.status === 'undecided') {
    setSessionBrowserReturn(hasFilterParams ? SETTLED : readSavedFilters(universeId));
  } else if (sessionBrowserReturn.status === 'restoring' && hasFilterParams) {
    setSessionBrowserReturn(SETTLED);
  }

  // The saved filters cover a single return, so they're cleared as soon as this visit decides what
  // to show, whether or not they were used. Otherwise a later, unrelated visit to the browser in the
  // same tab would bring back filters from a session the creator looked at long ago.
  //
  // StrictMode and every router update re-run this effect, so the ref keeps it acting only once.
  // Writing the URL is the one side effect, which is why it happens here rather than in the
  // decision above: render can run more than once for a single commit.
  const hasUsedSavedFiltersRef = useRef(false);
  useEffect(() => {
    if (sessionBrowserReturn.status === 'undecided' || hasUsedSavedFiltersRef.current) {
      return;
    }
    hasUsedSavedFiltersRef.current = true;
    clearSessionBrowserReturnSearch(universeId);
    if (sessionBrowserReturn.status === 'restoring') {
      syncSessionBrowserFiltersToUrl(
        router,
        sessionBrowserReturn.dateRange,
        sessionBrowserReturn.sessionFilters,
      );
    }
  }, [router, sessionBrowserReturn, universeId]);

  // Filters are saved only when the creator heads into one of this experience's sessions. That's
  // the trip the breadcrumb and left nav bring them back from. Leaving for any other page saves
  // nothing, so the browser opens on its defaults as usual next time. A session opened in a new tab
  // doesn't change the route here, so it doesn't save either.
  const search = useMemo(
    () => sessionBrowserFiltersToSearch(dateRange, sessionFilters),
    [dateRange, sessionFilters],
  );
  useEffect(() => {
    // Route change URLs include the app's base path, so the session path is matched wherever it
    // sits in the URL. The trailing slash keeps the browser's own shallow filter updates from
    // matching.
    const sessionDetailsPathPrefix = `${dashboard.getClientSessionsUrl(universeId)}/`;
    const handleRouteChangeStart = (url: string) => {
      if (url.includes(sessionDetailsPathPrefix)) {
        saveSessionBrowserReturnSearch(universeId, search);
      }
    };
    router.events.on('routeChangeStart', handleRouteChangeStart);
    return () => {
      router.events.off('routeChangeStart', handleRouteChangeStart);
    };
  }, [router.events, search, universeId]);

  return sessionBrowserReturn.status !== 'settled';
};

export default useSessionBrowserReturn;
