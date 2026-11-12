import React, { useCallback, useMemo } from 'react';
import {
  AgreementCandidateIndexSortBy,
  AgreementCandidateIndexSortDirection,
  AgreementStatus,
  type AgreementCandidateResponse,
} from '@rbx/client-content-licensing-api/v1';
import {
  Badge,
  Button,
  Checkbox,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  type TBadgeProps,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { AssetThumbnailSize, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import IpTableCellLink from '../../components/IpTableCellLink';
import type { AgreementStatusesColumnProps } from '../../license-manager/agreements/components/IphMatchStatusLabel';
import type {
  UniverseMatchesBulkSelection,
  UniverseMatchesTableProps,
} from '../../license-manager/agreements/components/UniverseMatchesTable.types';
import useUniverseMatchesResolvedSelection from '../../license-manager/agreements/hooks/useUniverseMatchesResolvedSelection';
import useUniverseMatchRowData from '../../license-manager/agreements/hooks/useUniverseMatchRowData';
import { getMatchStatusPresentation } from '../../license-manager/agreements/utils/matchStatusPresentation';
import { IPH_AGREEMENT_CANDIDATE_DETAILS_HREF } from '../../license-manager/urls';
import {
  getCreationDauRangeLabelFromEnum,
  getLifetimeVisitsRangeLabelFromEnum,
} from '../../license-manager/utils/dauEnum';

interface UnifiedUniverseMatchRowProps {
  match: AgreementCandidateResponse;
  onSelectMatch: (match: AgreementCandidateResponse) => void;
  agreementStatusesColumn?: AgreementStatusesColumnProps;
  isSelected?: boolean;
  bulkSelection?: UniverseMatchesBulkSelection;
}

const statusToneToBadgeVariant: Record<
  ReturnType<typeof getMatchStatusPresentation>['tone'],
  TBadgeProps['variant']
> = {
  default: 'Neutral',
  error: 'Alert',
  success: 'Success',
  warning: 'Warning',
};

const UnifiedMatchStatusBadge = ({
  status,
  isError,
}: {
  status?: AgreementStatus;
  isError?: boolean;
}) => {
  const { translate } = useTranslation();
  const presentation = getMatchStatusPresentation(status, isError);

  return (
    <Badge
      icon={presentation.icon === 'time' ? 'icon-regular-clock' : 'icon-regular-circle-i'}
      label={translate(presentation.translationKey)}
      variant={statusToneToBadgeVariant[presentation.tone]}
      shape='Box'
    />
  );
};

const UnifiedMatchStatus = ({
  agreementId,
  column,
}: {
  agreementId: string | null | undefined;
  column: AgreementStatusesColumnProps;
}) => {
  const { translate } = useTranslation();

  if (!agreementId) {
    return <UnifiedMatchStatusBadge />;
  }

  if (column.isError) {
    return (
      <span className='text-body-medium [color:var(--content-alert)]'>
        {translate('Error.LoadingData')}
      </span>
    );
  }

  const rowError = column.errorsByAgreementId?.[agreementId];
  const status = column.statusByAgreementId?.[agreementId];
  if (status === undefined && rowError === undefined && column.isPending) {
    return <Skeleton variant='Text' width='50%' />;
  }

  return (
    <UnifiedMatchStatusBadge
      status={status ?? AgreementStatus.None}
      isError={rowError !== undefined}
    />
  );
};

const selectionSkeleton = <Skeleton variant='Rectangle' width={24} height={24} />;
const textSkeleton = <Skeleton variant='Text' width='50%' />;
const selectionColumnClassName =
  'width-[56px] stroke-muted [border-right-style:solid] [border-right-width:1px]';
const interactiveSelectionColumnClassName = `${selectionColumnClassName} cursor-pointer hover:bg-shift-100`;
const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

const UnifiedUniverseMatchRow = ({
  match,
  onSelectMatch,
  agreementStatusesColumn,
  isSelected,
  bulkSelection,
}: UnifiedUniverseMatchRowProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { locale } = useLocalization();
  const {
    contentMaturity,
    creatorDisplayName,
    displayName: resolvedDisplayName,
    experienceId,
    gameName,
    hasGameError,
    ipFamilyName,
    isGameUnavailable,
    isPending,
  } = useUniverseMatchRowData(match);
  const columnCount = (agreementStatusesColumn ? 7 : 6) + (bulkSelection ? 1 : 0);
  const displayName = resolvedDisplayName ?? translate('Label.Unknown');
  const handleToggleSelection = useCallback(() => {
    if (match.id) {
      bulkSelection?.onToggle(match, displayName, creatorDisplayName);
    }
  }, [bulkSelection, creatorDisplayName, displayName, match]);
  const handleSelectionCellClick = useCallback(
    (event: React.MouseEvent<HTMLTableCellElement>) => {
      event.stopPropagation();
      handleToggleSelection();
    },
    [handleToggleSelection],
  );

  if (isPending) {
    return (
      <TableRow aria-hidden='true'>
        {bulkSelection && (
          <TableCell className={selectionColumnClassName}>{selectionSkeleton}</TableCell>
        )}
        <TableCell>
          <div className='flex min-width-0 items-center gap-small'>
            <Skeleton variant='Rectangle' width={42} height={42} />
            <div className='flex min-width-0 grow-1 flex-col gap-xsmall'>
              {textSkeleton}
              {textSkeleton}
            </div>
          </div>
        </TableCell>
        <TableCell>{textSkeleton}</TableCell>
        {agreementStatusesColumn && <TableCell>{textSkeleton}</TableCell>}
        <TableCell>{textSkeleton}</TableCell>
        <TableCell>{textSkeleton}</TableCell>
        <TableCell>{textSkeleton}</TableCell>
        <TableCell>{textSkeleton}</TableCell>
      </TableRow>
    );
  }

  if (hasGameError) {
    return (
      <TableRow>
        <TableCell colSpan={columnCount}>
          <span className='text-body-medium [color:var(--content-alert)]'>
            {translate('Error.LoadingData')}
          </span>
        </TableCell>
      </TableRow>
    );
  }

  if (isGameUnavailable) {
    return (
      <TableRow>
        {bulkSelection && <TableCell className={selectionColumnClassName} />}
        <TableCell>
          {translate('Error.ExperienceNotAvailable', { id: match.candidateId ?? '' })}
        </TableCell>
        <TableCell>-</TableCell>
        {agreementStatusesColumn && <TableCell>-</TableCell>}
        <TableCell>-</TableCell>
        <TableCell>-</TableCell>
        <TableCell>-</TableCell>
        <TableCell>
          {match.discoveredAt ? formatDate(match.discoveredAt, locale ?? Locale.English) : '-'}
        </TableCell>
      </TableRow>
    );
  }

  const matchDetailsHref = match.id ? IPH_AGREEMENT_CANDIDATE_DETAILS_HREF(match.id) : undefined;
  const handleActivate = () => onSelectMatch(match);
  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    handleActivate();
  };
  const handleRowKeyDown = (event: React.KeyboardEvent<HTMLTableRowElement>) => {
    if (!matchDetailsHref && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      handleActivate();
    }
  };
  const matchLink = (label?: string) =>
    matchDetailsHref ? (
      <IpTableCellLink href={matchDetailsHref} label={label} onClick={handleLinkClick} />
    ) : null;
  const selectAriaLabel = tPendingTranslation(
    'Select {matchName}',
    'Accessible label for selecting a match for an action.',
    translationKey('Label.UnifiedMatches.SelectMatch', TranslationNamespace.AgreementsManager),
    { matchName: displayName },
  );

  return (
    <TableRow
      isInteractive
      isHoverable
      isSelected={isSelected}
      role={matchDetailsHref ? undefined : 'button'}
      tabIndex={matchDetailsHref ? undefined : 0}
      onKeyDown={handleRowKeyDown}
      onClick={handleActivate}>
      {bulkSelection && (
        <TableCell
          className={interactiveSelectionColumnClassName}
          onClick={handleSelectionCellClick}>
          <Checkbox
            className='inline-flex'
            size='Medium'
            placement='Start'
            aria-label={selectAriaLabel}
            isChecked={match.id ? bulkSelection.isSelected(match.id) : false}
            isDisabled={!match.id}
            onCheckedChange={handleToggleSelection}
            onClick={stopPropagation}
            onKeyDown={stopPropagation}
          />
        </TableCell>
      )}
      <TableCell className='relative min-width-[184px]'>
        {matchLink(displayName)}
        <div className='flex min-width-0 items-center gap-small'>
          <Thumbnail2d
            alt={gameName ?? ''}
            targetId={experienceId}
            size={AssetThumbnailSize._50x50}
            skeletonVariant='square'
            containerClass='block size-[42px] shrink-0 padding-none'
            type={ThumbnailTypes.gameIcon}
          />
          <div className='flex min-width-0 grow-1 flex-col gap-xsmall'>
            <span className='text-body-medium content-default'>{gameName}</span>
            <span className='text-body-small content-muted'>{creatorDisplayName}</span>
          </div>
        </div>
      </TableCell>
      <TableCell className='relative'>
        {matchLink()}
        {ipFamilyName}
      </TableCell>
      {agreementStatusesColumn && (
        <TableCell className='relative'>
          {matchLink()}
          <UnifiedMatchStatus agreementId={match.agreementId} column={agreementStatusesColumn} />
        </TableCell>
      )}
      <TableCell className='relative'>
        {matchLink()}
        {translate(getCreationDauRangeLabelFromEnum(match.dau7DayBucket))}
      </TableCell>
      <TableCell className='relative'>
        {matchLink()}
        {translate(
          getLifetimeVisitsRangeLabelFromEnum(match.creatorLifetimeVisitBucket ?? undefined),
        )}
      </TableCell>
      <TableCell className='relative'>
        {matchLink()}
        {contentMaturity}
      </TableCell>
      <TableCell className='relative'>
        {matchLink()}
        <span className='[display:contents]'>
          {match.discoveredAt
            ? formatDate(match.discoveredAt, locale ?? Locale.English)
            : translate('Label.Unknown')}
        </span>
      </TableCell>
    </TableRow>
  );
};

interface SortableHeaderProps {
  label: string;
  sortKey: AgreementCandidateIndexSortBy;
  activeSortBy?: AgreementCandidateIndexSortBy;
  sortDirection?: AgreementCandidateIndexSortDirection;
  onSort?: (sortBy: AgreementCandidateIndexSortBy) => void;
}

const SortableHeader = ({
  label,
  sortKey,
  activeSortBy,
  sortDirection,
  onSort,
}: SortableHeaderProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const isActive = activeSortBy === sortKey;
  const direction =
    isActive && sortDirection === AgreementCandidateIndexSortDirection.Desc
      ? 'descending'
      : isActive
        ? 'ascending'
        : 'none';
  const sortLabel = tPendingTranslation(
    'Sort by {columnName}',
    'Accessible action for sorting the Unified Matches table by a column.',
    translationKey('Action.UnifiedMatches.SortByColumn', TranslationNamespace.AgreementsManager),
    { columnName: label },
  );

  return (
    <TableHeaderCell
      sortDirection={direction}
      onSort={onSort ? () => onSort(sortKey) : undefined}
      sortLabel={sortLabel}>
      {label}
    </TableHeaderCell>
  );
};

const UnifiedUniverseMatchesTable = ({
  dataReq,
  onSelectMatch,
  agreementStatusesColumn,
  selectedMatchId,
  bulkSelection,
  hiddenCandidateIds,
  sortBy,
  sortDirection,
  onSort,
  onLoadMore,
}: UniverseMatchesTableProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const {
    allAgreementCandidates: loadedAgreementCandidates,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = dataReq;
  const allAgreementCandidates = useMemo(() => {
    if (!hiddenCandidateIds?.length) {
      return loadedAgreementCandidates;
    }
    const hiddenCandidateIdSet = new Set(hiddenCandidateIds);
    return loadedAgreementCandidates.filter(
      ({ id }) => id == null || !hiddenCandidateIdSet.has(id),
    );
  }, [hiddenCandidateIds, loadedAgreementCandidates]);
  const { areAllLoadedRowsResolved, areAllResolvedRowsSelected, resolvedSelectionRows } =
    useUniverseMatchesResolvedSelection(allAgreementCandidates, bulkSelection);
  const isBulkSelectionDisabled = !areAllLoadedRowsResolved || resolvedSelectionRows.length === 0;
  const handleSelectionHeaderClick = useCallback(
    (event: React.MouseEvent<HTMLTableCellElement>) => {
      event.stopPropagation();
      if (!isBulkSelectionDisabled) {
        bulkSelection?.onToggleAll(resolvedSelectionRows, !areAllResolvedRowsSelected);
      }
    },
    [areAllResolvedRowsSelected, bulkSelection, isBulkSelectionDisabled, resolvedSelectionRows],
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
    <div>
      <div className='scroll-x'>
        <Table size='Medium' variant='Divided' className='min-width-[900px] [table-layout:auto]'>
          <TableHeader>
            <TableRow>
              {bulkSelection && (
                <TableHeaderCell
                  className={interactiveSelectionColumnClassName}
                  onClick={handleSelectionHeaderClick}>
                  <Checkbox
                    size='Medium'
                    placement='Start'
                    aria-label={selectLoadedMatchesLabel}
                    isChecked={areAllResolvedRowsSelected}
                    isDisabled={isBulkSelectionDisabled}
                    onCheckedChange={(checked) =>
                      bulkSelection.onToggleAll(resolvedSelectionRows, checked === true)
                    }
                    onClick={stopPropagation}
                    onKeyDown={stopPropagation}
                  />
                </TableHeaderCell>
              )}
              <TableHeaderCell className='min-width-[184px]'>
                {translate('Label.Experience')}
              </TableHeaderCell>
              <TableHeaderCell>{translate('Label.IpFamily')}</TableHeaderCell>
              {agreementStatusesColumn && (
                <TableHeaderCell>{translate('Label.Status')}</TableHeaderCell>
              )}
              <SortableHeader
                label={translate('Label.DauRange')}
                sortKey={AgreementCandidateIndexSortBy.Dau7DayBucket}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
              <SortableHeader
                label={translate('Label.LifetimeVisitsRange')}
                sortKey={AgreementCandidateIndexSortBy.CreatorLifetimeVisitBucket}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
              <SortableHeader
                label={translate('Label.ContentMaturity')}
                sortKey={AgreementCandidateIndexSortBy.ContentMaturity}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
              <SortableHeader
                label={translate('Label.DateMatched')}
                sortKey={AgreementCandidateIndexSortBy.DiscoveredAt}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {allAgreementCandidates.map((match) => (
              <UnifiedUniverseMatchRow
                key={match.id}
                match={match}
                onSelectMatch={onSelectMatch}
                agreementStatusesColumn={agreementStatusesColumn}
                isSelected={selectedMatchId != null && match.id === selectedMatchId}
                bulkSelection={bulkSelection}
              />
            ))}
          </TableBody>
        </Table>
      </div>
      {hasNextPage && (
        <div className='flex justify-center padding-large'>
          <Button
            onClick={() => {
              onLoadMore?.();
              void fetchNextPage();
            }}
            isDisabled={isFetchingNextPage}
            variant='Standard'>
            {isFetchingNextPage ? translate('Label.Loading') : translate('Action.LoadMore')}
          </Button>
        </div>
      )}
    </div>
  );
};

export default UnifiedUniverseMatchesTable;
