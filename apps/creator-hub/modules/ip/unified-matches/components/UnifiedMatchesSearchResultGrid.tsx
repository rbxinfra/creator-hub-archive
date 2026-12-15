import { useCallback, useEffect, useMemo } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import type { SearchSource } from '../../rights/components/matches/SearchEnums';
import UnifiedMatchesSearchResultTile from './UnifiedMatchesSearchResultTile';

interface UnifiedMatchesSearchResultGridProps {
  results: readonly UnifiedSearchContent[];
  source: SearchSource;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => void;
  isSelected: (result: UnifiedSearchContent) => boolean;
  onToggle: (result: UnifiedSearchContent) => void;
}

const UnifiedMatchesSearchResultGrid = ({
  results,
  source,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  fetchNextPage,
  isSelected,
  onToggle,
}: UnifiedMatchesSearchResultGridProps) => {
  const { translate } = useTranslation();

  useEffect(() => {
    document.getElementById(SCROLL_CONTAINER_ID)?.dispatchEvent(new Event('scroll'));
  }, [hasNextPage, results.length]);

  const handleFetchNextPage = useCallback(() => {
    if (!isFetchingNextPage && !isFetchNextPageError) {
      fetchNextPage();
    }
  }, [fetchNextPage, isFetchNextPageError, isFetchingNextPage]);

  const loadingIndicator = useMemo(
    () => (
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          size='Medium'
          ariaLabel={translate('Label.Loading')}
        />
      </div>
    ),
    [translate],
  );

  return (
    <InfiniteScroll
      dataLength={results.length}
      next={handleFetchNextPage}
      hasMore={hasNextPage}
      loader={isFetchingNextPage ? loadingIndicator : undefined}
      scrollableTarget={SCROLL_CONTAINER_ID}>
      <div className='grid width-full gap-large items-start [grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr))] medium:[grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr))]'>
        {results.map((result) => (
          <UnifiedMatchesSearchResultTile
            key={`${result.contentType ?? 'unknown'}:${result.contentId ?? 'unknown'}`}
            result={result}
            source={source}
            isSelected={isSelected(result)}
            onToggle={onToggle}
          />
        ))}
      </div>
      {isFetchNextPageError ? (
        <div className='flex justify-center padding-large'>
          <Button type='button' variant='Standard' size='Medium' onClick={fetchNextPage}>
            {translate('Action.Retry')}
          </Button>
        </div>
      ) : null}
    </InfiniteScroll>
  );
};

export default UnifiedMatchesSearchResultGrid;
