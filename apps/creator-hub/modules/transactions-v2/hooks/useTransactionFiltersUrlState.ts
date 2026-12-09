import type { ParsedUrlQuery } from 'node:querystring';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import type { TransactionFiltersConfig } from '../components/shared/TransactionFiltersDrawer';
import {
  type TransactionFilterUrlState,
  hasTransactionFilterQuery,
  parseTransactionFilterQuery,
  serializeTransactionFilterQuery,
  transactionFilterQueryKey,
  withoutTransactionFilterQuery,
} from '../utils/transactionFilterUrl';

// A null query skips URL hydration when the workspace changed before the panel mounted.
export const InitialTransactionFilterQueryContext = createContext<
  ParsedUrlQuery | null | undefined
>(undefined);

export interface UseTransactionFiltersUrlStateOptions {
  /** The `tab` query value whose filters the URL holds while that tab is active. */
  tab: string;
  config: TransactionFiltersConfig;
  active: boolean;
  /** Stops writing to the URL, such as while the Robux tab shows one wallet payout. */
  disabled?: boolean;
  /** Replaces the URL state on mount, such as when another tab opens this one on given IDs. */
  initialState?: TransactionFilterUrlState;
  /** Whether to seed from the URL on mount. Off after a holder switch, whose URL holds the old holder's filters. */
  hydrateFromUrl?: boolean;
  /** Called when the state is replaced from a URL change this hook didn't make, so callers can reset paging. */
  onUrlStateChange?: () => void;
}

/**
 * Owns a transaction tab's filters, date range, sort, and page size, seeds them from the URL, and
 * mirrors them back to it with a shallow replace that keeps every other query param.
 */
const useTransactionFiltersUrlState = ({
  tab,
  config,
  active,
  disabled = false,
  initialState,
  hydrateFromUrl = true,
  onUrlStateChange,
}: UseTransactionFiltersUrlStateOptions) => {
  const router = useRouter();
  const { query, isReady } = router;
  const savedQuery = useContext(InitialTransactionFilterQueryContext);
  const [initial] = useState(() => {
    const currentTabQuery = query.tab === tab ? query : {};
    const initialQuery = hasTransactionFilterQuery(currentTabQuery)
      ? currentTabQuery
      : (savedQuery ?? currentTabQuery);
    return (
      initialState ??
      parseTransactionFilterQuery(hydrateFromUrl && savedQuery !== null ? initialQuery : {}, config)
    );
  });
  const [filters, setFilters] = useState(initial.filters);
  const [dateRange, setDateRange] = useState(initial.dateRange);
  const [sortOrder, setSortOrder] = useState(initial.sortOrder);
  const [pageSize, setPageSize] = useState(initial.pageSize);
  // The URL's filter params as of the last sync, or null when there is no baseline to compare to.
  const syncedQueryKeyRef = useRef<string | null>(null);
  // Replaces sent but not yet reflected in `query`, so their echoes aren't mistaken for outside changes.
  const pendingQueryKeysRef = useRef<string[]>([]);
  const onUrlStateChangeRef = useRef(onUrlStateChange);

  useEffect(() => {
    onUrlStateChangeRef.current = onUrlStateChange;
  }, [onUrlStateChange]);

  useEffect(() => {
    // TransactionsContainer clears these params when it changes `tab`, so wait for that first.
    if (!active || disabled || !isReady || query.tab !== tab) {
      syncedQueryKeyRef.current = null;
      pendingQueryKeysRef.current = [];
      return;
    }
    const queryKey = transactionFilterQueryKey(query);
    const pendingIndex = pendingQueryKeysRef.current.indexOf(queryKey);
    if (pendingIndex >= 0) {
      pendingQueryKeysRef.current = pendingQueryKeysRef.current.slice(pendingIndex + 1);
      syncedQueryKeyRef.current = queryKey;
    } else if (syncedQueryKeyRef.current !== null && syncedQueryKeyRef.current !== queryKey) {
      const next = parseTransactionFilterQuery(query, config);
      syncedQueryKeyRef.current = queryKey;
      pendingQueryKeysRef.current = [];
      setFilters(next.filters);
      setDateRange(next.dateRange);
      setSortOrder(next.sortOrder);
      setPageSize(next.pageSize);
      onUrlStateChangeRef.current?.();
      return;
    }
    const serialized = serializeTransactionFilterQuery(
      { filters, dateRange, sortOrder, pageSize },
      config,
    );
    const serializedKey = transactionFilterQueryKey(serialized);
    if (serializedKey === queryKey) {
      syncedQueryKeyRef.current = queryKey;
      return;
    }
    if (pendingQueryKeysRef.current.includes(serializedKey)) {
      return;
    }
    syncedQueryKeyRef.current ??= queryKey;
    pendingQueryKeysRef.current = [...pendingQueryKeysRef.current, serializedKey];
    void router.replace(
      {
        pathname: router.pathname,
        query: { ...withoutTransactionFilterQuery(query), ...serialized },
      },
      undefined,
      { shallow: true },
    );
  }, [
    active,
    config,
    dateRange,
    disabled,
    filters,
    isReady,
    pageSize,
    query,
    router,
    sortOrder,
    tab,
  ]);

  return {
    filters,
    setFilters,
    dateRange,
    setDateRange,
    sortOrder,
    setSortOrder,
    pageSize,
    setPageSize,
  };
};

/**
 * Whether `holderKey` is the first holder this component saw once one loaded. A later holder, such
 * as another group, must not read the URL, which still holds the first holder's filters.
 */
export const useIsFirstHolder = (holderKey: string, hasHolder: boolean): boolean => {
  const [firstHolderKey, setFirstHolderKey] = useState(hasHolder ? holderKey : null);
  if (firstHolderKey === null && hasHolder) {
    setFirstHolderKey(holderKey);
  }
  return firstHolderKey === null || firstHolderKey === holderKey;
};

export default useTransactionFiltersUrlState;
