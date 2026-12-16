import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import type { SearchSource } from '../../rights/components/matches/SearchEnums';
import SearchResults from './SearchResults';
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
  return (
    <SearchResults
      dataLength={results.length}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      isFetchNextPageError={isFetchNextPageError}
      fetchNextPage={fetchNextPage}>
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
    </SearchResults>
  );
};

export default UnifiedMatchesSearchResultGrid;
