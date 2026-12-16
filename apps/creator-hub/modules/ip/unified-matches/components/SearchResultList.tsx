import { useCallback, useMemo } from 'react';
import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import { UnifiedSearchContentContentTypeEnum } from '@rbx/client-rights/v1';
import {
  Checkbox,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  AssetThumbnailSize,
  BundleThumbnailSize,
  Thumbnail2d,
  ThumbnailTypes,
} from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { SearchSource } from '../../rights/components/matches/SearchEnums';
import { getSearchResultContentHref, getSearchResultCreatorHref } from '../utils/searchResultLinks';
import SearchResults from './SearchResults';

interface SearchResultListProps {
  results: readonly UnifiedSearchContent[];
  source: SearchSource;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => void;
  isSelected: (result: UnifiedSearchContent) => boolean;
  isSelectionLimitReached: boolean;
  onToggle: (result: UnifiedSearchContent) => void;
  onToggleAll: (results: readonly UnifiedSearchContent[], isSelected: boolean) => void;
  onActivate?: (result: UnifiedSearchContent) => void;
}

const selectionColumnClassName =
  '[width:72px] [min-width:72px] [max-width:72px] stroke-muted [border-right-style:solid] [border-right-width:1px]';
const interactiveSelectionColumnClassName = `${selectionColumnClassName} cursor-pointer hover:bg-shift-100`;
const creationColumnClassName = '[min-width:280px]';
const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

interface SearchResultRowProps {
  result: UnifiedSearchContent;
  source: SearchSource;
  isSelected: boolean;
  onToggle: (result: UnifiedSearchContent) => void;
  onActivate?: (result: UnifiedSearchContent) => void;
}

const SearchResultRow = ({
  result,
  source,
  isSelected,
  onToggle,
  onActivate,
}: SearchResultRowProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const contentName = result.contentName ?? translate('Label.Unknown');
  const contentHref = getSearchResultContentHref(result, source);
  const creatorHref = getSearchResultCreatorHref(result);
  const creatorName = result.creator?.displayName;
  const contentId = Number(result.contentId);
  const isBundle = result.contentType === UnifiedSearchContentContentTypeEnum.Bundle;
  const selectLabel = tPendingTranslation(
    'Select {matchName}',
    'Accessible label for selecting a match for an action.',
    translationKey('Label.UnifiedMatches.SelectMatch', TranslationNamespace.AgreementsManager),
    { matchName: contentName },
  );
  const handleToggle = useCallback(() => onToggle(result), [onToggle, result]);
  const handleActivate = useCallback(() => {
    // TODO - aquach - MUS-3027 - Replace temporary row selection with single-result activation.
    (onActivate ?? onToggle)(result);
  }, [onActivate, onToggle, result]);
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTableRowElement>) => {
      if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        handleActivate();
      }
    },
    [handleActivate],
  );

  return (
    <TableRow
      isInteractive
      isHoverable
      isSelected={isSelected}
      tabIndex={0}
      aria-selected={isSelected}
      onClick={handleActivate}
      onKeyDown={handleKeyDown}>
      <TableCell className={selectionColumnClassName}>
        <Checkbox
          className='inline-flex'
          size='Medium'
          placement='Start'
          aria-label={selectLabel}
          isChecked={isSelected}
          isDisabled={!result.contentId}
          onCheckedChange={handleToggle}
          onClick={stopPropagation}
          onKeyDown={stopPropagation}
        />
      </TableCell>
      <TableCell className={creationColumnClassName}>
        <div className='flex min-width-0 items-center gap-medium'>
          <Thumbnail2d
            alt=''
            targetId={Number.isSafeInteger(contentId) ? contentId : 0}
            size={isBundle ? BundleThumbnailSize._150x150 : AssetThumbnailSize._50x50}
            skeletonVariant='square'
            containerClass='block size-1000 shrink-0 padding-none radius-medium clip'
            type={isBundle ? ThumbnailTypes.bundleThumbnail : ThumbnailTypes.assetThumbnail}
          />
          <div className='flex min-width-0 grow-1 flex-col gap-xsmall'>
            {contentHref ? (
              <Link
                className='width-fit max-width-full self-start text-body-medium content-emphasis text-no-wrap text-truncate-split'
                href={contentHref}
                target='_blank'
                rel='noopener noreferrer'
                onClick={stopPropagation}
                onKeyDown={stopPropagation}>
                {contentName}
              </Link>
            ) : (
              <span className='text-body-medium content-emphasis text-no-wrap text-truncate-split'>
                {contentName}
              </span>
            )}
            {creatorName ? (
              creatorHref ? (
                <Link
                  className='width-fit max-width-full self-start text-body-small content-muted text-no-wrap text-truncate-split'
                  href={creatorHref}
                  target='_blank'
                  rel='noopener noreferrer'
                  onClick={stopPropagation}
                  onKeyDown={stopPropagation}>
                  <span className='[display:contents]'>{`@${creatorName}`}</span>
                </Link>
              ) : (
                <span className='text-body-small content-muted text-no-wrap text-truncate-split'>
                  <span className='[display:contents]'>{`@${creatorName}`}</span>
                </span>
              )
            ) : null}
          </div>
        </div>
      </TableCell>
      {source === SearchSource.Avatar ? (
        <TableCell>
          <span className='[display:contents]'>
            {translate(isBundle ? 'Label.Bundle' : 'Label.Asset')}
          </span>
        </TableCell>
      ) : null}
    </TableRow>
  );
};

const SearchResultList = ({
  results,
  source,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  fetchNextPage,
  isSelected,
  isSelectionLimitReached,
  onToggle,
  onToggleAll,
  onActivate,
}: SearchResultListProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const selectableResults = useMemo(
    () => results.filter(({ contentId }) => Boolean(contentId)),
    [results],
  );
  const selectedResultCount = selectableResults.filter(isSelected).length;
  const areAllResultsSelected =
    selectableResults.length > 0 && selectedResultCount === selectableResults.length;
  const shouldClearLoadedResults =
    areAllResultsSelected || (isSelectionLimitReached && selectedResultCount > 0);
  const selectAllState =
    !areAllResultsSelected && shouldClearLoadedResults ? 'indeterminate' : areAllResultsSelected;
  const handleToggleAll = useCallback(
    (shouldSelect: boolean) => onToggleAll(selectableResults, shouldSelect),
    [onToggleAll, selectableResults],
  );
  const handleSelectionHeaderClick = useCallback(
    (event: React.MouseEvent<HTMLTableCellElement>) => {
      event.stopPropagation();
      handleToggleAll(!shouldClearLoadedResults);
    },
    [handleToggleAll, shouldClearLoadedResults],
  );
  const selectLoadedMatchesLabel = tPendingTranslation(
    'Select all loaded matches',
    'Accessible label for selecting every match currently loaded in the table.',
    translationKey(
      'Label.UnifiedMatches.SelectLoadedMatches',
      TranslationNamespace.AgreementsManager,
    ),
  );

  return (
    <SearchResults
      dataLength={results.length}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      isFetchNextPageError={isFetchNextPageError}
      fetchNextPage={fetchNextPage}>
      <div className='width-full min-width-0 [&>div]:bg-none [&>div]:max-width-full [&>div]:!scroll-x'>
        <Table size='Medium' variant='Framed' className='[min-width:720px] [table-layout:fixed]'>
          <colgroup>
            <col className='width-[72px]' />
            <col />
            {source === SearchSource.Avatar ? <col className='width-[160px]' /> : null}
          </colgroup>
          <TableHeader>
            <TableRow>
              <TableHeaderCell
                className={interactiveSelectionColumnClassName}
                onClick={handleSelectionHeaderClick}>
                <Checkbox
                  className='inline-flex'
                  size='Medium'
                  placement='Start'
                  aria-label={selectLoadedMatchesLabel}
                  isChecked={selectAllState}
                  isDisabled={selectableResults.length === 0}
                  onCheckedChange={() => handleToggleAll(!shouldClearLoadedResults)}
                  onClick={stopPropagation}
                  onKeyDown={stopPropagation}
                />
              </TableHeaderCell>
              <TableHeaderCell className={creationColumnClassName}>
                {translate('Label.Creation')}
              </TableHeaderCell>
              {source === SearchSource.Avatar ? (
                <TableHeaderCell>{translate('Label.Type')}</TableHeaderCell>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((result) => (
              <SearchResultRow
                key={`${result.contentType ?? 'unknown'}:${result.contentId ?? 'unknown'}`}
                result={result}
                source={source}
                isSelected={isSelected(result)}
                onToggle={onToggle}
                onActivate={onActivate}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </SearchResults>
  );
};

export default SearchResultList;
