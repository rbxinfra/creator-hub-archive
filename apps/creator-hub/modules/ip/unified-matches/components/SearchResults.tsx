import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';

interface SearchResultsProps {
  children: ReactNode;
  dataLength: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => void;
}

const SearchResults = ({
  children,
  dataLength,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  fetchNextPage,
}: SearchResultsProps) => {
  const { translate } = useTranslation();

  useEffect(() => {
    document.getElementById(SCROLL_CONTAINER_ID)?.dispatchEvent(new Event('scroll'));
  }, [dataLength, hasNextPage]);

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
      dataLength={dataLength}
      next={handleFetchNextPage}
      hasMore={hasNextPage}
      loader={isFetchingNextPage ? loadingIndicator : undefined}
      style={{ overflow: 'visible' }}
      scrollableTarget={SCROLL_CONTAINER_ID}>
      {children}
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

export default SearchResults;
