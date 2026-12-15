import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@rbx/intl';
import { SearchDisplayCategory } from '../../clients/docSiteSearchType';
import {
  type ToolboxSearchResult,
  useToolboxSearchClient,
} from '../../clients/toolboxSearchClient';
import { useSearchConfig } from '../../contexts/SearchConfigContext';
import { ESearchInteraction } from '../../eventStream/enum/DocsSiteSearch';
import throwError from '../../utilities/error';
import { trackSearchPerformed } from '../searchEvents';
import type { TSearchListItem } from '../types/SearchListItem';
import { mapStoreResultsToListItems } from '../utils/storeSearchTransform';

const NUM_RESULTS_TO_GET = 14;

export interface UseStoreSearchOptions {
  query: string;
  isContentTypeFilterDefault: boolean;
  isDisplayFilterDefault: boolean;
  displayFilter: SearchDisplayCategory;
  searchSessionId: string;
  locale: Locale;
  translate: (key: string, params?: Record<string, string>) => string;
}

export interface UseStoreSearchReturn {
  storeResults: TSearchListItem[];
  isStoreLoading: boolean;
  /** The query storeResults are for: until a new query's arrive, the last query's stay. */
  storeResultsQuery: string;
}

export function useStoreSearch({
  query,
  isContentTypeFilterDefault,
  isDisplayFilterDefault,
  displayFilter,
  searchSessionId,
  locale,
  translate,
}: UseStoreSearchOptions): UseStoreSearchReturn {
  const toolboxSearchClient = useToolboxSearchClient();
  const { eventLogger, currentProduct } = useSearchConfig();
  const [storeResults, setStoreResults] = useState<TSearchListItem[]>([]);
  const [isStoreLoading, setIsStoreLoading] = useState(false);
  const [storeResultsQuery, setStoreResultsQuery] = useState('');
  // Per-session cache of mapped results keyed by query. Toggling the display
  // filter (All <-> Store, or drilling into Hub/Learn and back) re-runs this
  // effect with an unchanged query; without a cache that would re-issue the
  // multi-category fetch and re-fire the "search performed" analytics event,
  // double-counting Store impressions and deflating Store CTR. Scoped to the
  // hook instance (ref) so cached resultRefs keep this session's searchSessionId.
  // It holds raw results, not built links, so a query cached while the flag
  // lookup failed picks up `?version=N` once the flag resolves.
  const resultCacheRef = useRef<
    Map<string, { results: ToolboxSearchResult[]; searchSessionId: string }>
  >(new Map());

  useEffect(() => {
    if (query.length === 0) {
      setStoreResults([]);
      setStoreResultsQuery('');
      setIsStoreLoading(false);
      return undefined;
    }

    const shouldFetchStore =
      isContentTypeFilterDefault &&
      (isDisplayFilterDefault || displayFilter === SearchDisplayCategory.Store);

    if (!shouldFetchStore) {
      setStoreResults([]);
      setStoreResultsQuery(query);
      setIsStoreLoading(false);
      return undefined;
    }

    // Already fetched this query in the current session: restore the cached
    // results without re-fetching or re-logging the performed event. (An empty
    // array is a valid cache hit, so check presence via `has`.)
    const cached = resultCacheRef.current.get(query);
    let invalidated = false;
    if (cached != null) {
      const restoreCached = async () => {
        const isAssetVersionInUrlEnabled = await toolboxSearchClient.isAssetVersionInUrlEnabled();
        if (invalidated) {
          return;
        }
        setStoreResults(
          mapStoreResultsToListItems(
            cached.results,
            cached.searchSessionId,
            locale,
            translate,
            isAssetVersionInUrlEnabled,
          ),
        );
        setStoreResultsQuery(query);
        setIsStoreLoading(false);
      };
      void restoreCached();
      return () => {
        invalidated = true;
      };
    }

    setIsStoreLoading(true);

    const fetchStore = async () => {
      try {
        const [response, isAssetVersionInUrlEnabled] = await Promise.all([
          toolboxSearchClient.search({
            query,
            limit: NUM_RESULTS_TO_GET,
          }),
          toolboxSearchClient.isAssetVersionInUrlEnabled(),
        ]);
        if (invalidated) {
          return;
        }
        const items = mapStoreResultsToListItems(
          response.results,
          searchSessionId,
          locale,
          translate,
          isAssetVersionInUrlEnabled,
        );
        setStoreResults(items);
        setStoreResultsQuery(query);
        setIsStoreLoading(false);
        // Don't cache (or log) error responses so a later trigger can retry.
        if (!response.isError) {
          resultCacheRef.current.set(query, { results: response.results, searchSessionId });
          if (items.length > 0) {
            trackSearchPerformed({
              eventLogger,
              category: 'Store',
              interaction: ESearchInteraction.Input,
              isRecommended: false,
              isSemantic: false,
              locale,
              query,
              currentProduct,
              searchResults: items.flatMap((item) => (item.resultRef ? [item.resultRef] : [])),
              searchSessionId,
            });
          }
        }
      } catch (e) {
        if (invalidated) {
          return;
        }
        throwError(
          `useStoreSearch: failed to fetch Store search results ${e instanceof Error ? e.message : String(e)}`,
        );
        setStoreResults([]);
        setStoreResultsQuery(query);
        setIsStoreLoading(false);
      }
    };

    void fetchStore();

    return () => {
      invalidated = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, isContentTypeFilterDefault, isDisplayFilterDefault, displayFilter]);

  return { storeResults, isStoreLoading, storeResultsQuery };
}
