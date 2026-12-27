import React from 'react';
import type { AgreementCandidateResponse } from '@rbx/client-content-licensing-api/v1';
import { AgreementCandidateIndexSortBy } from '@rbx/client-content-licensing-api/v1';
import { Checkbox } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes, AssetThumbnailSize } from '@rbx/thumbnails';
import {
  Table,
  TableContainer,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Typography,
  Button,
  makeStyles,
  Skeleton,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import CellError from '../../../components/error/CellError';
import IpTableCellLink from '../../../components/IpTableCellLink';
import IpTableRow from '../../../components/IpTableRow';
import CreatorName from '../../components/CreatorName';
import { IPH_AGREEMENT_CANDIDATE_DETAILS_HREF } from '../../urls';
import {
  getCreationDauRangeLabelFromEnum,
  getLifetimeVisitsRangeLabelFromEnum,
} from '../../utils/dauEnum';
import useUniverseMatchesResolvedSelection from '../hooks/useUniverseMatchesResolvedSelection';
import useUniverseMatchRowData from '../hooks/useUniverseMatchRowData';
import IphMatchStatusLabel, { type AgreementStatusesColumnProps } from './IphMatchStatusLabel';
import SortableMatchesHeader from './SortableMatchesHeader';
import type {
  UniverseMatchesBulkSelection,
  UniverseMatchesTableProps,
} from './UniverseMatchesTable.types';

const useStyles = makeStyles()(() => ({
  experienceColumn: {
    minWidth: 184,
    '@media (max-width: 800px)': {
      minWidth: 125,
    },
  },
  experienceCell: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    '@media (max-width: 800px)': {
      flexDirection: 'column',
      alignItems: 'flex-start',
    },
  },
  thumbnailContainer: {
    width: 42,
    height: 42,
    flexShrink: 0,
    display: 'block',
    padding: 0,
  },
  authorName: {
    marginTop: 4,
  },
  loadMoreContainer: {
    textAlign: 'center',
    padding: 16,
  },
}));

export type { AgreementStatusesColumnProps };
export type {
  GetUniverseMatchDetailsAction,
  UniverseMatchDetailsAction,
  UniverseMatchesBulkSelection,
  UniverseMatchesBulkSelectionRow,
  UniverseMatchesTableProps,
} from './UniverseMatchesTable.types';

/** Foundation Tailwind: flex text column so % skeleton widths resolve in `experienceCell` flex row. */
const experienceCellTextClassName =
  'grow-1 min-width-0 basis-0 max-[800px]:grow-0 max-[800px]:shrink-0 max-[800px]:width-full';

const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

interface MatchRowProps {
  match: AgreementCandidateResponse;
  onSelectMatch: (match: AgreementCandidateResponse) => void;
  agreementStatusesColumn?: AgreementStatusesColumnProps;
  isSelected?: boolean;
  bulkSelection?: UniverseMatchesBulkSelection;
}

/**
 * A row component for a single match
 */
const MatchRow: React.FC<MatchRowProps> = ({
  match,
  onSelectMatch,
  agreementStatusesColumn,
  isSelected,
  bulkSelection,
}) => {
  const { classes } = useStyles();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { locale } = useLocalization();
  const {
    contentMaturity,
    creatorName,
    creatorType,
    creatorHasVerifiedBadge,
    displayName: resolvedDisplayName,
    experienceId,
    gameName,
    hasGameError,
    ipFamilyName,
    isGameUnavailable,
    isPending: isSelectionRowPending,
  } = useUniverseMatchRowData(match);

  const handleActivate = () => {
    onSelectMatch(match);
  };

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    handleActivate();
  };

  if (isSelectionRowPending) {
    return (
      <IpTableRow>
        {bulkSelection && (
          <TableCell>
            <Skeleton variant='square' width={24} height={24} animate />
          </TableCell>
        )}
        <TableCell className={classes.experienceColumn}>
          <div className={classes.experienceCell}>
            <Skeleton
              variant='square'
              width={42}
              height={42}
              className={classes.thumbnailContainer}
              animate
            />
            <div className={experienceCellTextClassName}>
              <Skeleton variant='text' animate width='50%' />
              <Skeleton variant='text' animate width='50%' />
            </div>
          </div>
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        {agreementStatusesColumn && (
          <TableCell>
            <Skeleton variant='text' animate width='50%' />
          </TableCell>
        )}
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
      </IpTableRow>
    );
  }

  if (hasGameError) {
    return (
      <IpTableRow>
        <TableCell colSpan={(agreementStatusesColumn ? 7 : 6) + (bulkSelection ? 1 : 0)}>
          <CellError />
        </TableCell>
      </IpTableRow>
    );
  }

  if (isGameUnavailable) {
    return (
      <IpTableRow>
        {bulkSelection && <TableCell />}
        <TableCell className={classes.experienceColumn}>
          <div className={classes.experienceCell}>
            {translate('Error.ExperienceNotAvailable', {
              id: match.candidateId ?? '',
            })}
          </div>
        </TableCell>
        <TableCell>-</TableCell>
        {agreementStatusesColumn && <TableCell>-</TableCell>}
        <TableCell>-</TableCell>
        <TableCell>-</TableCell>
        <TableCell>-</TableCell>
        <TableCell>
          {match.discoveredAt ? formatDate(match.discoveredAt, locale ?? Locale.English) : '-'}
        </TableCell>
      </IpTableRow>
    );
  }

  const matchDetailsHref = match.id ? IPH_AGREEMENT_CANDIDATE_DETAILS_HREF(match.id) : undefined;
  const displayName = resolvedDisplayName ?? translate('Label.Unknown');
  const selectAriaLabel = tPendingTranslation(
    'Select {matchName}',
    'Accessible label for selecting a match for an action.',
    translationKey('Label.UnifiedMatches.SelectMatch', TranslationNamespace.AgreementsManager),
    { matchName: displayName },
  );
  const matchLink = (label?: string) =>
    matchDetailsHref ? (
      <IpTableCellLink href={matchDetailsHref} label={label} onClick={handleLinkClick} />
    ) : null;

  return (
    <IpTableRow
      onActivate={handleActivate}
      isInteractive={matchDetailsHref !== undefined}
      isSelected={isSelected}>
      {bulkSelection && (
        <TableCell>
          <Checkbox
            className='inline-flex'
            size='Medium'
            placement='Start'
            aria-label={selectAriaLabel}
            isChecked={match.id ? bulkSelection.isSelected(match.id) : false}
            isDisabled={!match.id}
            onCheckedChange={() => bulkSelection.onToggle(match, displayName)}
            onClick={stopPropagation}
            onKeyDown={stopPropagation}
          />
        </TableCell>
      )}
      <TableCell className={`${classes.experienceColumn} relative`}>
        {matchLink(displayName)}
        <div className={classes.experienceCell}>
          <Thumbnail2d
            alt={gameName ?? ''}
            targetId={experienceId}
            size={AssetThumbnailSize._50x50}
            skeletonVariant='square'
            containerClass={classes.thumbnailContainer}
            type={ThumbnailTypes.gameIcon}
          />
          <div className={experienceCellTextClassName}>
            <Typography component='div' variant='body2'>
              {gameName}
            </Typography>
            <Typography
              variant='caption'
              color='secondary'
              className={classes.authorName}
              component='div'>
              {creatorName ? (
                <CreatorName
                  creatorName={creatorName}
                  creatorType={creatorType}
                  hasVerifiedBadge={creatorHasVerifiedBadge}
                />
              ) : null}
            </Typography>
          </div>
        </div>
      </TableCell>
      <TableCell className='relative'>
        {matchLink()}
        {ipFamilyName}
      </TableCell>
      {agreementStatusesColumn && (
        <IphMatchStatusLabel
          agreementId={match.agreementId}
          column={agreementStatusesColumn}
          cellClassName='relative'
          cellLink={matchLink()}
        />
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
        <span className='[display:contents]'>{matchLink()}</span>
        <span className='[display:contents]'>
          {match.discoveredAt
            ? formatDate(match.discoveredAt, locale ?? Locale.English)
            : translate('Label.Unknown')}
        </span>
      </TableCell>
    </IpTableRow>
  );
};

/**
 * Renders Universe matches. Collectible matches are rendered by CollectibleMatchesTable.
 */
const UniverseMatchesTable: React.FC<UniverseMatchesTableProps> = ({
  dataReq,
  onSelectMatch,
  agreementStatusesColumn,
  selectedMatchId,
  bulkSelection,
  sortBy,
  sortDirection,
  onSort,
  onLoadMore,
}) => {
  const { classes } = useStyles();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);

  const { allAgreementCandidates, fetchNextPage, hasNextPage, isFetchingNextPage } = dataReq;
  const { areAllLoadedRowsResolved, areAllResolvedRowsSelected, resolvedSelectionRows } =
    useUniverseMatchesResolvedSelection(allAgreementCandidates, bulkSelection);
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
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              {bulkSelection && (
                <TableCell>
                  <Checkbox
                    size='Medium'
                    placement='Start'
                    aria-label={selectLoadedMatchesLabel}
                    isChecked={areAllResolvedRowsSelected}
                    isDisabled={!areAllLoadedRowsResolved || resolvedSelectionRows.length === 0}
                    onCheckedChange={(checked) =>
                      bulkSelection.onToggleAll(resolvedSelectionRows, checked === true)
                    }
                  />
                </TableCell>
              )}
              <TableCell className={classes.experienceColumn}>
                {translate('Label.Experience')}
              </TableCell>
              <TableCell>{translate('Label.IpFamily')}</TableCell>
              {agreementStatusesColumn && <TableCell>{translate('Label.Status')}</TableCell>}
              <SortableMatchesHeader
                label={translate('Label.DauRange')}
                sortKey={AgreementCandidateIndexSortBy.Dau7DayBucket}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
              <SortableMatchesHeader
                label={translate('Label.LifetimeVisitsRange')}
                sortKey={AgreementCandidateIndexSortBy.CreatorLifetimeVisitBucket}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
              <SortableMatchesHeader
                label={translate('Label.ContentMaturity')}
                sortKey={AgreementCandidateIndexSortBy.ContentMaturity}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
              <SortableMatchesHeader
                label={translate('Label.DateMatched')}
                sortKey={AgreementCandidateIndexSortBy.DiscoveredAt}
                activeSortBy={sortBy}
                sortDirection={sortDirection}
                onSort={onSort}
              />
            </TableRow>
          </TableHead>
          <TableBody>
            {allAgreementCandidates.map((match) => (
              <MatchRow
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
      </TableContainer>

      {hasNextPage && (
        <div className={classes.loadMoreContainer}>
          <Button
            onClick={() => {
              onLoadMore?.();
              void fetchNextPage();
            }}
            disabled={isFetchingNextPage}
            variant='outlined'
            color='secondary'>
            {isFetchingNextPage ? translate('Label.Loading') : translate('Action.LoadMore')}
          </Button>
        </div>
      )}
    </div>
  );
};

export default UniverseMatchesTable;
