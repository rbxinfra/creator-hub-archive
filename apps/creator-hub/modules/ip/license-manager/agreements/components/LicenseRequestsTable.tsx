import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import type { RequestedScanCandidateResponse } from '@rbx/client-content-licensing-api/v1';
import { AgreementCandidateStatus } from '@rbx/client-content-licensing-api/v1';
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ProgressCircle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
  type TBadgeProps,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { AssetThumbnailSize, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import CellError from '../../../components/error/CellError';
import IpLoadError from '../../../components/error/IpLoadError';
import { useIpFamilyQuery } from '../../../ipFamilies/hooks/ipFamily';
import { IP_FAMILIES_HREF } from '../../../ipFamilies/urls';
import CreatorName from '../../components/CreatorName';
import { IPH_AGREEMENT_DETAILS_HREF } from '../../urls';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
  useLicenseManagerLoggerLogOnce,
} from '../../utils/logger';
import useDebouncedContentMaturity, {
  NO_CONTENT_MATURITY_FOUND_FOR_ID,
} from '../hooks/experienceGuidelines';
import { NO_GAME_FOUND_FOR_ID, useDebouncedGameDetails } from '../hooks/games';
import { useManualMatchesQuery } from '../hooks/useManualMatchesQuery';

const noWrapCellClassName = 'text-no-wrap';
const experienceColumnClassName = '[width:300px] [min-width:260px]';
const experienceContentClassName = '[max-width:calc(300px_-_2*var(--padding-xlarge))]';
const stickyActionsHeaderClassName =
  'sticky [right:0] [z-index:2] min-width-1400 !padding-left-small !padding-right-small';
const stickyActionsCellClassName =
  'sticky [right:0] [z-index:1] min-width-1400 !padding-left-small !padding-right-small';

interface MatchNotApprovedDialogProps {
  gameName: string;
  ipFamilyName: string;
  isOpen: boolean;
  onClose: () => void;
}

const MatchNotApprovedDialog = ({
  gameName,
  ipFamilyName,
  isOpen,
  onClose,
}: MatchNotApprovedDialogProps) => {
  const { translate } = useTranslation();
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        onClose();
      }
    },
    [onClose],
  );

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance={false}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-y-xsmall'>
          <DialogTitle className='text-heading-small margin-y-none padding-bottom-xsmall'>
            {translate('Heading.MatchNotApproved')}
          </DialogTitle>
          <span className='text-body-medium content-default margin-none padding-bottom-xsmall'>
            {translate('Description.MatchNotApproved')}
          </span>
          <span className='text-label-large content-emphasis padding-bottom-xsmall'>
            {translate('Label.Experience')}
          </span>
          <span className='text-body-medium content-default margin-none padding-bottom-xsmall'>
            {gameName}
          </span>
          <span className='text-label-large content-emphasis padding-bottom-xsmall'>
            {translate('Label.IpFamily')}
          </span>
          <span className='text-body-medium content-default margin-none'>{ipFamilyName}</span>
        </DialogBody>
        <DialogFooter>
          <Button className='width-full' onClick={onClose} variant='Standard'>
            {translate('Label.OK')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

interface LicenseRequestActionsMenuProps {
  requestedMatch: RequestedScanCandidateResponse;
  gameName: string;
  ipFamilyName: string;
}

const LicenseRequestActionsMenu = ({
  requestedMatch,
  gameName,
  ipFamilyName,
}: LicenseRequestActionsMenuProps) => {
  const router = useRouter();
  const { logEvent } = useLicenseManagerLogger();
  const { translate } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isMatchNotApprovedDialogOpen, setIsMatchNotApprovedDialogOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { status, agreementId } = requestedMatch;

  const handleOpenChange = useCallback((open: boolean) => {
    setIsOpen(open);
    if (!open) {
      requestAnimationFrame(() => triggerRef.current?.blur());
    }
  }, []);
  const handleViewAgreement = useCallback(() => {
    if (!agreementId) {
      return;
    }
    setIsOpen(false);
    logEvent(
      LicenseManagerClickEvent.MatchesTableViewApprovedManualScanCandidateAgreementClickEvent,
      {
        candidate: requestedMatch.id ?? '',
      },
    );
    void router.push(IPH_AGREEMENT_DETAILS_HREF(agreementId));
  }, [agreementId, logEvent, requestedMatch.id, router]);
  const handleViewMatchNotApprovedDialog = useCallback(() => {
    setIsOpen(false);
    logEvent(LicenseManagerClickEvent.MatchesTableViewRejectedManualScanCandidateReasonClickEvent, {
      candidate: requestedMatch.id ?? '',
    });
    setIsMatchNotApprovedDialogOpen(true);
  }, [logEvent, requestedMatch.id]);
  const handleCloseMatchNotApprovedDialog = useCallback(() => {
    setIsMatchNotApprovedDialogOpen(false);
  }, []);

  if (
    status === AgreementCandidateStatus.Pending ||
    (status === AgreementCandidateStatus.Approved && !agreementId)
  ) {
    return null;
  }

  const actionsLabel = translate('Action.MoreOptions');
  return (
    <>
      <div>
        <Popover open={isOpen} onOpenChange={handleOpenChange}>
          <PopoverTrigger asChild>
            <IconButton
              ariaLabel={actionsLabel}
              as='button'
              icon='icon-filled-three-dots-vertical'
              isCircular
              isSelected={isOpen}
              ref={triggerRef}
              size='Small'
              variant='OverMedia'
            />
          </PopoverTrigger>
          <PopoverContent align='end' ariaLabel={actionsLabel} side='bottom'>
            <Menu size='Small'>
              {status === AgreementCandidateStatus.Approved && (
                <MenuItem
                  value='view-agreement'
                  title={translate('Action.ViewAgreement')}
                  onSelect={handleViewAgreement}
                />
              )}
              {status === AgreementCandidateStatus.Rejected && (
                <MenuItem
                  value='view-archive-reason'
                  title={translate('Label.ViewArchiveReason')}
                  onSelect={handleViewMatchNotApprovedDialog}
                />
              )}
            </Menu>
          </PopoverContent>
        </Popover>
      </div>
      <MatchNotApprovedDialog
        gameName={gameName}
        ipFamilyName={ipFamilyName}
        isOpen={isMatchNotApprovedDialogOpen}
        onClose={handleCloseMatchNotApprovedDialog}
      />
    </>
  );
};

const NoRequestsContent = ({
  openDialog,
  maxLimit,
}: {
  openDialog?: () => void;
  maxLimit: number;
}) => {
  const { translate } = useTranslation();
  const requestButton = (
    <Button isDisabled={!openDialog} onClick={openDialog} size='Medium' variant='Standard'>
      {translate('Action.RequestMatch')}
    </Button>
  );

  return (
    <EmptyStateBorder>
      <EmptyState
        title={translate('Heading.NoRequestsYet')}
        size='small'
        description={translate('Description.NoPendingRequests')}
        illustration='findPeople'>
        <div className='flex gap-small'>
          <Button asChild size='Medium' variant='Emphasis'>
            <Link href={IP_FAMILIES_HREF}>{translate('Action.UpdateIpLibrary')}</Link>
          </Button>
          {openDialog ? (
            requestButton
          ) : (
            <Tooltip
              position='bottom-center'
              title={translate('Label.DailyLimitReached', {
                maxLimit: maxLimit.toString(),
              })}>
              <TooltipTrigger asChild>
                <span>{requestButton}</span>
              </TooltipTrigger>
            </Tooltip>
          )}
        </div>
      </EmptyState>
    </EmptyStateBorder>
  );
};

const statusPresentation: Record<
  AgreementCandidateStatus,
  { variant: TBadgeProps['variant']; translationKey: string }
> = {
  Pending: { variant: 'Warning', translationKey: 'Label.Pending' },
  Approved: { variant: 'Success', translationKey: 'Label.OfferSent' },
  Rejected: { variant: 'Neutral', translationKey: 'Label.Archived' },
};

const textSkeleton = <Skeleton variant='Text' width='50%' />;

const LicenseRequestRow = ({
  requestedMatch,
}: {
  requestedMatch: RequestedScanCandidateResponse;
}) => {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const experienceId = Number(requestedMatch.candidateId);
  const gameRequest = useDebouncedGameDetails(experienceId);
  const maturityRequest = useDebouncedContentMaturity(experienceId);
  const ipFamilyRequest = useIpFamilyQuery(requestedMatch.ipFamilyId ?? undefined);

  if (gameRequest.isPending || maturityRequest.isPending || ipFamilyRequest.isPending) {
    return (
      <TableRow aria-hidden='true'>
        <TableCell className={experienceColumnClassName}>
          <div className='flex min-width-0 items-center gap-medium'>
            <Skeleton variant='Rectangle' width={48} height={48} />
            <div className='flex min-width-0 grow-1 flex-col gap-xsmall'>
              {textSkeleton}
              {textSkeleton}
            </div>
          </div>
        </TableCell>
        <TableCell>{textSkeleton}</TableCell>
        <TableCell>{textSkeleton}</TableCell>
        <TableCell>{textSkeleton}</TableCell>
        <TableCell>{textSkeleton}</TableCell>
        <TableCell className={stickyActionsCellClassName}>
          <Skeleton variant='Rectangle' width={40} height={40} />
        </TableCell>
      </TableRow>
    );
  }

  if (gameRequest.error) {
    return (
      <TableRow>
        <TableCell colSpan={6}>
          <CellError />
        </TableCell>
      </TableRow>
    );
  }

  if (gameRequest.data === NO_GAME_FOUND_FOR_ID) {
    return (
      <TableRow>
        <TableCell className={experienceColumnClassName}>
          {translate('Error.ExperienceNotAvailable', { id: requestedMatch.candidateId ?? '' })}
        </TableCell>
        <TableCell>-</TableCell>
        <TableCell>-</TableCell>
        <TableCell>-</TableCell>
        <TableCell>
          {requestedMatch.createdAt
            ? formatDate(requestedMatch.createdAt, locale ?? Locale.English)
            : translate('Label.Unknown')}
        </TableCell>
        <TableCell className={stickyActionsCellClassName} />
      </TableRow>
    );
  }

  const contentMaturity =
    maturityRequest.error || maturityRequest.data === NO_CONTENT_MATURITY_FOUND_FOR_ID
      ? translate('Label.MaturityRatingNoneAvailable')
      : (maturityRequest.data ?? translate('Label.MaturityRatingNoneAvailable'));
  const creatorName = gameRequest.data?.creator?.name ?? translate('Label.Unknown');
  const gameName = gameRequest.data?.name ?? translate('Label.Unknown');
  const ipFamilyName = ipFamilyRequest.data?.name ?? translate('Label.Unknown');
  const status = statusPresentation[requestedMatch.status ?? AgreementCandidateStatus.Pending];

  return (
    <TableRow className='group'>
      <TableCell className={experienceColumnClassName}>
        <div className='flex min-width-0 items-center gap-medium'>
          <Thumbnail2d
            alt={gameName}
            targetId={experienceId}
            size={AssetThumbnailSize._50x50}
            skeletonVariant='square'
            containerClass='block size-1000 shrink-0 padding-none radius-medium clip'
            type={ThumbnailTypes.gameIcon}
          />
          <div
            className={`flex min-width-0 grow-1 flex-col gap-xsmall ${experienceContentClassName}`}>
            <span
              className='text-body-medium content-emphasis text-no-wrap text-truncate-split'
              title={gameName}>
              {gameName}
            </span>
            <CreatorName
              creatorName={creatorName}
              creatorType={gameRequest.data?.creator?.type}
              hasVerifiedBadge={gameRequest.data?.creator?.hasVerifiedBadge === true}
              className='text-body-small content-muted'
              textClassName='text-no-wrap'
            />
          </div>
        </div>
      </TableCell>
      <TableCell className={noWrapCellClassName}>{ipFamilyName}</TableCell>
      <TableCell className={noWrapCellClassName}>{contentMaturity}</TableCell>
      <TableCell className={noWrapCellClassName}>
        <Badge label={translate(status.translationKey)} shape='Box' variant={status.variant} />
      </TableCell>
      <TableCell className={noWrapCellClassName}>
        {requestedMatch.updatedAt
          ? formatDate(requestedMatch.updatedAt, locale ?? Locale.English)
          : translate('Label.Unknown')}
      </TableCell>
      <TableCell align='end' className={stickyActionsCellClassName}>
        <div className='flex justify-end'>
          <LicenseRequestActionsMenu
            requestedMatch={requestedMatch}
            gameName={gameName}
            ipFamilyName={ipFamilyName}
          />
        </div>
      </TableCell>
    </TableRow>
  );
};

interface LicenseRequestsTableProps {
  openDialog?: () => void;
}

const LicenseRequestsTable = ({ openDialog }: LicenseRequestsTableProps) => {
  const { translate } = useTranslation();
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const manualCandidatesQuery = useManualMatchesQuery({ pageSize: 50 });

  if (manualCandidatesQuery.isPending) {
    return (
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          ariaLabel={translate('Label.Loading')}
          size='Medium'
          variant='Indeterminate'
        />
      </div>
    );
  }
  if (manualCandidatesQuery.error) {
    return <IpLoadError error={manualCandidatesQuery.error} />;
  }

  const { allManualCandidates, fetchNextPage, hasNextPage, isFetchingNextPage } =
    manualCandidatesQuery;
  if (allManualCandidates.length === 0) {
    logOnce(LicenseManagerImpressionEvent.EmptyStateMatchesTableNoPendingRequests);
    return (
      <NoRequestsContent
        openDialog={openDialog}
        maxLimit={manualCandidatesQuery.maxDailyLimit ?? 0}
      />
    );
  }

  return (
    <div className='flex flex-col width-full min-width-0'>
      <div className='width-full min-width-0 [&>div]:bg-none [&>div]:max-width-full [&>div]:!scroll-x'>
        <Table size='Medium' variant='Framed' className='[min-width:1000px] [table-layout:auto]'>
          <TableHeader>
            <TableRow>
              <TableHeaderCell className={`${experienceColumnClassName} ${noWrapCellClassName}`}>
                {translate('Label.Experience')}
              </TableHeaderCell>
              <TableHeaderCell className={noWrapCellClassName}>
                {translate('Label.IpFamily')}
              </TableHeaderCell>
              <TableHeaderCell className={noWrapCellClassName}>
                {translate('Label.ContentMaturity')}
              </TableHeaderCell>
              <TableHeaderCell className={noWrapCellClassName}>
                {translate('Label.Status')}
              </TableHeaderCell>
              <TableHeaderCell className={noWrapCellClassName}>
                {translate('Label.LastUpdated')}
              </TableHeaderCell>
              <TableHeaderCell className={stickyActionsHeaderClassName}>
                <VisuallyHidden>{translate('Label.Actions')}</VisuallyHidden>
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {allManualCandidates.map((requestedMatch) => (
              <LicenseRequestRow key={requestedMatch.id} requestedMatch={requestedMatch} />
            ))}
          </TableBody>
        </Table>
      </div>
      {hasNextPage && (
        <div className='flex justify-center padding-large'>
          <Button
            onClick={() => {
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

export default LicenseRequestsTable;
