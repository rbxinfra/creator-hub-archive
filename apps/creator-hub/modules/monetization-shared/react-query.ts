import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { retryWithRateLimitBackoff } from './retry';

/**
 * A lightweight type that matches the shape of TanStack's InfiniteData
 * We only strictly care about the pages array for this logic.
 */
type InfiniteDataShape<TPage> = {
  pages: TPage[];
};

export type UseInfiniteReducerOptions<TPage, TResult> = {
  /** The starting value of the accumulator (e.g., 0 or false) */
  initialValue: TResult;
  /** Function to combine the current accumulated state with the next page */
  reducer: (acc: TResult, page: TPage) => TResult;
  /** Optional function to break the loop early if a condition is met */
  shouldShortCircuit?: (acc: TResult) => boolean;
};

const DEFAULT_SHORT_CIRCUIT_CALLBACK = () => false;
const isLatched = (acc: boolean) => acc;
// Shared so the flat-map initial value keeps its identity across renders; the reducer never mutates it.
const EMPTY_ITEMS: never[] = [];

/**
 * A generalized accumulator for useInfiniteQuery that securely handles cache invalidations
 * and avoids re-parsing old pages on fetchNextPage.
 *
 * @example
 * ```ts
 * // Example: Counter
 * function useCountEligibleItems() {
 *   const countSelector = useInfiniteAccumulator({
 *     initialValue: 0,
 *     reducer: (total, page) => total + countEligibleItems(page),
 *   });
 *
 *   const { data: totalCount } = useInfiniteQuery({
 *     queryKey: ['items'],
 *     queryFn: fetchItems,
 *     getNextPageParam: (lastPage) => lastPage.nextPageToken,
 *     select: countSelector,
 *   });
 *
 *   return totalCount;
 * }
 * ```
 *
 * @example
 * ```ts
 * * // Example: Latch
 * function useHasAnyFlaggedItems() {
 *   const latchSelector = useInfiniteAccumulator({
 *     initialValue: false,
 *     reducer: (found, page) => found || page.items.some(item => item.isFlagged),
 *     shouldShortCircuit: (found) => found === true,
 *   });
 *
 *   const { data: hasAnyFlaggedItems } = useInfiniteQuery({
 *     queryKey: ['items'],
 *     queryFn: fetchItems,
 *     getNextPageParam: (lastPage) => lastPage.nextPageToken,
 *     select: latchSelector,
 *   });
 *
 *   return hasAnyFlaggedItems;
 * }
 * ```
 */
export function useInfiniteReducer<
  TPage,
  TResult,
  TData extends InfiniteDataShape<TPage> = InfiniteDataShape<TPage>,
>({ initialValue, reducer, shouldShortCircuit }: UseInfiniteReducerOptions<TPage, TResult>) {
  const shortCircuit = shouldShortCircuit ?? DEFAULT_SHORT_CIRCUIT_CALLBACK;
  const resultRef = useRef<TResult>(initialValue); // Tracks current result
  const previousPagesRef = useRef<TPage[]>([]); // Tracks previous pages reference
  const cachedOptionsRef = useRef({ initialValue, reducer, shortCircuit }); // Options behind the cache

  const selectFn = useCallback(
    (data: TData): TResult => {
      // New options: drop the cache so every page is reprocessed with them. Pass stable
      // functions to keep the cache.
      const cachedOptions = cachedOptionsRef.current;
      if (
        cachedOptions.initialValue !== initialValue ||
        cachedOptions.reducer !== reducer ||
        cachedOptions.shortCircuit !== shortCircuit
      ) {
        cachedOptionsRef.current = { initialValue, reducer, shortCircuit };
        resultRef.current = initialValue;
        previousPagesRef.current = [];
      }

      const currentPages = data.pages;
      const previousPages = previousPagesRef.current;

      // SCENARIO 1: Cache is exactly the same reference
      if (currentPages === previousPages && currentPages.length === previousPages.length) {
        return resultRef.current;
      }

      const currentLength = currentPages.length;
      const previousLength = previousPages.length;

      const processPages = (pages: TPage[], startValue: TResult): TResult => {
        let acc = startValue;
        for (const page of pages) {
          acc = reducer(acc, page);
          if (shortCircuit(acc)) {
            break;
          }
        }
        return acc;
      };

      // SCENARIO 2: Invalidation or Reset Detection
      if (currentLength <= previousLength || currentLength === 1) {
        resultRef.current = processPages(currentPages, initialValue);
      }
      // SCENARIO 3: Append Detection
      else if (!shortCircuit(resultRef.current)) {
        const unparsedPages = currentPages.slice(previousLength);
        resultRef.current = processPages(unparsedPages, resultRef.current);
      }

      previousPagesRef.current = currentPages;
      return resultRef.current;
    },
    [initialValue, reducer, shortCircuit],
  );

  return selectFn;
}

/**
 * An optimized selector for useInfiniteQuery that only parses newly added pages.
 *
 * @param getPageCount A callback to extract the count from a single page
 * @returns A select function to be passed into useInfiniteQuery
 *
 * @example
 * ```ts
 * const counter = page => page.items.filter(isItemEligible).length;
 *
 * function useCountEligibleItems() {
 *   const countSelector = useInfiniteCountSelector(counter);
 *
 *   const { data: count } = useInfiniteQuery({
 *     queryKey: ['items'],
 *     queryFn: () => fetchItems(),
 *     getNextPageParam: (lastPage) => lastPage.nextPageToken,
 *     select: countSelector,
 *   });
 *
 *   return count;
 * }
 *
 * ```
 */
export function useInfiniteCounter<
  TPage,
  TData extends InfiniteDataShape<TPage> = InfiniteDataShape<TPage>,
>(getPageCount: (page: TPage) => number, shouldShortCircuit?: (acc: number) => boolean) {
  const reducer = useCallback(
    (acc: number, page: TPage) => acc + getPageCount(page),
    [getPageCount],
  );
  return useInfiniteReducer<TPage, number, TData>({
    initialValue: 0,
    reducer,
    shouldShortCircuit,
  });
}

/**
 * An optimized selector that checks if any page meets a condition.
 * Once true, it latches to true and entirely short-circuits future checks.
 *
 * @param checkPageCondition A function that returns a boolean for a given page
 * @returns A select function to be passed into useInfiniteQuery
 *
 * @example
 * ```ts
 * const isAnyPageEligible = (page) => page.items.some(isItemEligible);
 *
 * function useHasAnyEligibleItems() {
 *   const hasAnyEligibleSelector = useInfiniteLatchSelector(isAnyPageEligible);
 *
 *   const { data: hasAnyEligibleItems } = useInfiniteQuery({
 *     queryKey: ['items'],
 *     queryFn: () => fetchItems(),
 *     getNextPageParam: (lastPage) => lastPage.nextPageToken,
 *     select: hasAnyEligibleSelector,
 *   });
 *
 *   return hasAnyEligibleItems;
 * }
 * ```
 */
export function useInfiniteLatchSelector<
  TPage,
  TData extends InfiniteDataShape<TPage> = InfiniteDataShape<TPage>,
>(checkPageCondition: (page: TPage) => boolean) {
  const reducer = useCallback(
    (acc: boolean, page: TPage) => acc || checkPageCondition(page),
    [checkPageCondition],
  );
  return useInfiniteReducer<TPage, boolean, TData>({
    initialValue: false,
    reducer,
    shouldShortCircuit: isLatched,
  });
}

/**
 * An optimized selector that incrementally flat-maps items out of infinite query pages.
 * Only newly appended pages are processed on fetchNextPage; invalidations reprocess from scratch.
 *
 * Instead of reprocessing every page on each cache update, it only runs your selector on newly appended
 * pages — giving you the result of a full `pages.flatMap(...)` at the cost of processing only the latest page.
 *
 * Advisory note: selector/filter functions must be pure and stable to avoid unexpected behavior. This is intended
 * to optimize for the typical use case of flatmapping paginated data, rather than dynamically transforming / filtering
 * data. For that use case, it is recommend to transform / filter by page slice than the entire accumulated list.
 *
 * @param selector Extracts (and optionally transforms / filters) an array of items from a single page.
 * @param filter Optional predicate applied to items after selection
 * @returns A select function to be passed into useInfiniteQuery
 *
 * @example
 * ```ts
 * const flattenProducts = useInfiniteFlatMap<PageResponse, Product>(
 *   (page) => page.products.map(transformProduct),
 *   (product) => product.isEligible,
 * );
 *
 * const { data: products = [] } = useInfiniteQuery({
 *   queryKey: ['products'],
 *   queryFn: fetchProducts,
 *   select: flattenProducts,
 * });
 * ```
 */
export function useInfiniteFlatMap<
  TPage,
  TItem,
  TData extends InfiniteDataShape<TPage> = InfiniteDataShape<TPage>,
>(selector: (page: TPage) => TItem[], filter?: (item: TItem) => boolean) {
  const reducer = useCallback(
    (acc: TItem[], page: TPage) => {
      const items = selector(page);
      return acc.concat(filter ? items.filter(filter) : items);
    },
    [selector, filter],
  );
  return useInfiniteReducer<TPage, TItem[], TData>({
    initialValue: EMPTY_ITEMS,
    reducer,
  });
}

/**
 * Subset of `UseInfiniteQueryResult` that `useLoadInitialPages` depends on.
 * Consumers pass the return value of a domain-specific "count" hook
 * (e.g. `useCountDeveloperProducts`, `useCountGamePasses`).
 */
export type UseLoadInitialPagesCountResult = {
  /** Running total of items across all fetched pages (`undefined` while the first page is in flight). */
  data: number | undefined;
  /** `true` while the first page is still loading. */
  isLoading: boolean;
  /** `true` if the first page fetch failed. */
  isLoadingError: boolean;
  /** `true` if there are more pages available to fetch. */
  hasNextPage: boolean;
  /**
   * Fetches the next page. Must support `throwOnError` so the hook can detect
   * failures. Resolves to the post-fetch `{ data, hasNextPage }` so prefetch
   * loop can advance off the fetch result rather than the accumulated `count`.
   */
  fetchNextPage: (options?: { throwOnError: boolean }) => Promise<{
    /** Accumulated count after this fetch (the query's `select` output). */
    data: number | undefined;
    /** `true` if more pages remain after this fetch. */
    hasNextPage: boolean;
  }>;
};

export type UseLoadInitialPagesResult = {
  /** `true` when the count resolves to exactly 0. */
  readonly isEmpty: boolean;
  /** `true` once the accumulated count meets or exceeds `initialTotal`. */
  readonly hitInitialTotal: boolean;
  /** `true` while pages are still being pre-fetched (includes the first page load). */
  readonly isInitialLoading: boolean;
  /** `true` if any page fetch failed with a non-silent error. */
  readonly isInitialError: boolean;
};

/**
 * Default retries per page fetch in the prefetch loop. A 429 backs off
 * (`Retry-After` / exponential) between attempts; see
 * {@link retryWithRateLimitBackoff}. Override per call via `useLoadInitialPages`.
 */
const DEFAULT_PAGE_FETCH_RETRIES = 3;

/**
 * Shared hook that pre-fetches pages from an infinite query until a target
 * item count (`initialTotal`) is reached or there are no more pages.
 *
 * It is designed to sit on top of a domain-specific "count" hook that wraps
 * `useInfiniteQuery` with `useInfiniteCounter` as its `select`.
 *
 * @param countResult - The result object from the count hook (a subset of `UseInfiniteQueryResult<number>`).
 * @param initialTotal - Target number of items to pre-fetch. Use `Infinity` to load all pages.
 * @param pageFetchRetries - Retries per page fetch on a 429 (defaults to {@link DEFAULT_PAGE_FETCH_RETRIES}).
 * @returns Loading, error, empty, and threshold-hit flags.
 *
 * @example
 * ```ts
 * // Developer products
 * function useLoadInitialDeveloperProducts(params, options) {
 *   const countResult = useCountDeveloperProducts(params, options);
 *   return useLoadInitialPages(countResult, params.initialTotal ?? 3000);
 * }
 *
 * // Game passes
 * function useLoadInitialGamePasses(params, options) {
 *   const countResult = useCountGamePasses(params, options);
 *   return useLoadInitialPages(countResult, params.initialTotal ?? 3000);
 * }
 *
 * // Load ALL pages
 * function useLoadAllGamePasses(params, options) {
 *   const countResult = useCountGamePasses(params, options);
 *   return useLoadInitialPages(countResult, Infinity);
 * }
 * ```
 */
export function useLoadInitialPages(
  countResult: UseLoadInitialPagesCountResult,
  initialTotal: number,
  pageFetchRetries: number = DEFAULT_PAGE_FETCH_RETRIES,
): UseLoadInitialPagesResult {
  const { data: count, isLoading, isLoadingError, hasNextPage, fetchNextPage } = countResult;

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(false);
  const [isInitialError, setIsInitialError] = useState<boolean>(false);
  // Prevents a second prefetch loop from starting while one is already running.
  const isPrefetchingRef = useRef<boolean>(false);

  // Pages off each fetch's resolved `{ data, hasNextPage }` rather than the
  // accumulated `count`
  const prefetchUntilTarget = useCallback(
    async (loadedCount: number, hasMorePages: boolean) => {
      if (isPrefetchingRef.current) {
        return;
      }
      isPrefetchingRef.current = true;

      try {
        let currentCount = loadedCount;
        let canFetchMore = hasMorePages;
        while (currentCount < initialTotal && canFetchMore) {
          // Retries the page fetch; a 429 backs off so rate limits don't abort
          // the prefetch.
          const result = await retryWithRateLimitBackoff(
            () => fetchNextPage({ throwOnError: true }),
            pageFetchRetries,
          );
          currentCount = result.data ?? currentCount;
          canFetchMore = result.hasNextPage;
        }
        setIsInitialError(false);
        setIsInitialLoading(false);
      } catch (e) {
        if (e instanceof Error && 'silent' in e) {
          return;
        }

        setIsInitialError(true);
        setIsInitialLoading(false);
      } finally {
        isPrefetchingRef.current = false;
      }
    },
    [fetchNextPage, initialTotal, pageFetchRetries],
  );

  useEffect(() => {
    if (isLoading) {
      // oxlint-disable-next-line react/set-state-in-effect -- pre-existing: mirrors the query's loading state into the prefetch loop's state
      setIsInitialLoading(true);
      setIsInitialError(false);
    }

    if (count === undefined) {
      return;
    }

    if (count < initialTotal && hasNextPage) {
      void prefetchUntilTarget(count, hasNextPage);
    } else {
      setIsInitialLoading(false);
    }
  }, [count, isLoading, initialTotal, hasNextPage, prefetchUntilTarget]);

  return useMemo(
    () =>
      ({
        isEmpty: count === 0,
        hitInitialTotal: count !== undefined && count >= initialTotal,
        isInitialLoading: isInitialLoading || isLoading,
        isInitialError: isInitialError || isLoadingError,
      }) as const,
    [isInitialError, isInitialLoading, isLoading, isLoadingError, count, initialTotal],
  );
}
