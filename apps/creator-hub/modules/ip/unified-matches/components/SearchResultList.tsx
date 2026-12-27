import { useCallback, useMemo } from 'react';
import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import { UnifiedSearchContentContentTypeEnum } from '@rbx/client-rights/v1';
import {
  Checkbox,
  clsx,
  Link,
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
import type { SearchSource } from '../../rights/components/matches/SearchEnums';
import getUnifiedSearchItemSubtypeLabel from '../utils/getUnifiedSearchItemSubtypeLabel';
import { getSearchResultContentHref, getSearchResultCreatorHref } from '../utils/searchResultLinks';
import MatchRowActions, { type MatchRowActionDescriptor } from './MatchRowActions';
import SearchResults from './SearchResults';
import UnifiedMatchesStickyTable from './UnifiedMatchesStickyTable';

interface SearchResultListProps {
  results: readonly UnifiedSearchContent[];
  source: SearchSource.Avatar | SearchSource.Development;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => void;
  isSelected: (result: UnifiedSearchContent) => boolean;
  isActive: (result: UnifiedSearchContent) => boolean;
  isSelectionLimitReached: boolean;
  onToggle: (result: UnifiedSearchContent) => void;
  onToggleAll: (results: readonly UnifiedSearchContent[], isSelected: boolean) => void;
  onActivate: (result: UnifiedSearchContent) => void;
  getRowActions: (result: UnifiedSearchContent) => readonly MatchRowActionDescriptor[];
}

const selectionColumnClassName =
  'width-[56px] stroke-muted [border-right-style:solid] [border-right-width:1px]';
const interactiveSelectionColumnClassName = `${selectionColumnClassName} cursor-pointer hover:bg-shift-100`;
const noWrapCellClassName = 'text-no-wrap';
const creationColumnClassName = '[width:300px] [min-width:260px] [max-width:300px]';
const actionsHeaderClassName =
  'sticky [right:0] [z-index:2] [width:80px] [min-width:80px] [max-width:80px] !padding-left-small !padding-right-small ![background:linear-gradient(var(--color-shift-100),var(--color-shift-100)),var(--color-surface-0)] text-align-x-center';
const actionsCellClassName =
  'sticky [right:0] [z-index:1] [width:80px] [min-width:80px] [max-width:80px] !padding-left-small !padding-right-small text-align-x-center';
const selectedActionsCellBackground =
  '![background:linear-gradient(var(--color-shift-200),var(--color-shift-200)),var(--color-surface-0)]';
const hoverActionsCellBackground =
  'bg-surface-0 group-hover/unified-item-row:![background:linear-gradient(var(--color-state-hover),var(--color-state-hover)),var(--color-surface-0)]';
const rowClassName = 'group/unified-item-row';
const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

interface SearchResultRowProps {
  result: UnifiedSearchContent;
  source: SearchSource.Avatar | SearchSource.Development;
  isSelected: boolean;
  isActive: boolean;
  onToggle: (result: UnifiedSearchContent) => void;
  onActivate: (result: UnifiedSearchContent) => void;
  actions: readonly MatchRowActionDescriptor[];
}

const SearchResultRow = ({
  result,
  source,
  isSelected,
  isActive,
  onToggle,
  onActivate,
  actions,
}: SearchResultRowProps) => {
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const contentName = result.contentName ?? translate('Label.Unknown');
  const contentHref = getSearchResultContentHref(result, source);
  const creatorHref = getSearchResultCreatorHref(result);
  const creatorName = result.creator?.displayName;
  const contentId = Number(result.contentId);
  const isBundle = result.contentType === UnifiedSearchContentContentTypeEnum.Bundle;
  const itemSubtypeLabel = getUnifiedSearchItemSubtypeLabel(
    result,
    source,
    translate,
    translateWithNamespace,
    tPendingTranslation,
  );
  const selectLabel = tPendingTranslation(
    'Select {matchName}',
    'Accessible label for selecting a match for an action.',
    translationKey('Label.UnifiedMatches.SelectMatch', TranslationNamespace.AgreementsManager),
    { matchName: contentName },
  );
  const handleToggle = useCallback(() => onToggle(result), [onToggle, result]);
  const handleActivate = useCallback(() => onActivate(result), [onActivate, result]);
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
      data-ip-table-row-activatable
      className={rowClassName}
      isInteractive
      isHoverable
      isSelected={isActive}
      tabIndex={0}
      aria-selected={isActive}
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
                isExternal={false}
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
                  isExternal={false}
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
      <TableCell className={noWrapCellClassName}>
        <span className='[display:contents]'>{itemSubtypeLabel}</span>
      </TableCell>
      <TableCell
        className={clsx(
          actionsCellClassName,
          isActive ? selectedActionsCellBackground : hoverActionsCellBackground,
        )}>
        <MatchRowActions actions={actions} />
      </TableCell>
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
  isActive,
  isSelectionLimitReached,
  onToggle,
  onToggleAll,
  onActivate,
  getRowActions,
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
  const renderHeader = (headerKind: 'sticky' | 'semantic') => (
    <TableHeader
      role={headerKind === 'sticky' ? 'presentation' : undefined}
      data-unified-matches-measurement-header={headerKind === 'semantic' || undefined}
      data-unified-matches-sticky-table-header={headerKind === 'sticky' || undefined}>
      <TableRow role={headerKind === 'sticky' ? 'presentation' : undefined}>
        <TableHeaderCell
          role={headerKind === 'sticky' ? 'presentation' : undefined}
          className={interactiveSelectionColumnClassName}
          aria-label={headerKind === 'semantic' ? selectLoadedMatchesLabel : undefined}
          onClick={headerKind === 'sticky' ? handleSelectionHeaderClick : undefined}>
          {headerKind === 'sticky' ? (
            <Checkbox
              size='Medium'
              placement='Start'
              aria-label={selectLoadedMatchesLabel}
              isChecked={selectAllState}
              isDisabled={selectableResults.length === 0}
              onCheckedChange={() => handleToggleAll(!shouldClearLoadedResults)}
              onClick={stopPropagation}
              onKeyDown={stopPropagation}
            />
          ) : null}
        </TableHeaderCell>
        <TableHeaderCell
          role={headerKind === 'sticky' ? 'presentation' : undefined}
          aria-hidden={headerKind === 'sticky' || undefined}
          className={`${creationColumnClassName} ${noWrapCellClassName}`}>
          {translate('Label.Creation')}
        </TableHeaderCell>
        <TableHeaderCell
          role={headerKind === 'sticky' ? 'presentation' : undefined}
          aria-hidden={headerKind === 'sticky' || undefined}
          className={noWrapCellClassName}>
          {translate('Label.Type')}
        </TableHeaderCell>
        <TableHeaderCell
          role={headerKind === 'sticky' ? 'presentation' : undefined}
          aria-hidden={headerKind === 'sticky' || undefined}
          className={actionsHeaderClassName}>
          {translate('Label.Actions')}
        </TableHeaderCell>
      </TableRow>
    </TableHeader>
  );

  return (
    <SearchResults
      dataLength={results.length}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      isFetchNextPageError={isFetchNextPageError}
      fetchNextPage={fetchNextPage}>
      <UnifiedMatchesStickyTable
        className='[min-width:720px] [table-layout:auto]'
        renderHeader={renderHeader}>
        <TableBody>
          {results.map((result) => (
            <SearchResultRow
              key={`${result.contentType ?? 'unknown'}:${result.contentId ?? 'unknown'}`}
              result={result}
              source={source}
              isSelected={isSelected(result)}
              isActive={isActive(result)}
              onToggle={onToggle}
              onActivate={onActivate}
              actions={getRowActions(result)}
            />
          ))}
        </TableBody>
      </UnifiedMatchesStickyTable>
    </SearchResults>
  );
};

export default SearchResultList;
