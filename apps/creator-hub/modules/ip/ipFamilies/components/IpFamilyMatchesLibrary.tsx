import { useState } from 'react';
import NextLink from 'next/link';
import type { IPContent } from '@rbx/client-rights/v1';
import { IPContentContentTypeEnum, IPContentStatusEnum } from '@rbx/client-rights/v1';
import { useTranslation } from '@rbx/intl';
import { AssetThumbnailSize, ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import {
  Grid,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  makeStyles,
  ArchiveIcon,
  IconButton,
  Tooltip,
  EditIcon,
  CircularProgress,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { Pagination } from '@modules/miscellaneous/components';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import IpLoadError from '../../components/error/IpLoadError';
import IpTableRow from '../../components/IpTableRow';
import LinkButton from '../../components/LinkButton';
import useIpSnackbar from '../../hooks/useIpSnackbar';
import useCursorPagination, { usePaginationProps } from '../../rights/hooks/useCursorPagination';
import canArchiveIpContent from '../common/canArchiveIpContent';
import getIpContentTypeTranslationKey from '../common/getIpContentTypeTranslationKey';
import { SupportedRobloxAssetTypeEnum } from '../constants';
import { useArchiveIpContentMutation, useListIpContentsByFamilyQuery } from '../hooks/ipFamily';
import { IP_CONTENTS_CREATE_HREF } from '../urls';
import { getTranslationKeyFromLocale } from '../utils/languages';
import ArchiveIpContentModal from './ArchiveIpContentModal';
import IpContentDetailsDrawer from './IpContentDetailsDrawer';
import IpContentRejectReasonModal from './IpContentRejectReasonModal';
import IpContentStatusChip from './IpContentStatusChip';
import ThumbnailViewIpFamilyDetailsModal from './ThumbnailViewIpFamilyDetailsModal';

const useStyles = makeStyles<void, 'actionCell'>()((theme, _, classes) => ({
  row: {
    // we hide the action button on devices that supports hover
    // otherwise the button is always visible
    '@media (hover: hover)': {
      [`&:not(:hover) .${classes.actionCell}`]: {
        opacity: 0,
      },
    },
  },
  actionCell: {
    transition: 'opacity 0.2s',
    whiteSpace: 'nowrap',
  },
  linkButton: {
    paddingTop: '10px',
    fontSize: theme.typography.body2.fontSize,
  },
  imageContainer: {
    width: 40,
    height: 40,
    overflow: 'hidden',
    borderRadius: 4,
  },
  thumbnailContainer: {
    width: 40,
    height: 40,
    display: 'block',
    borderRadius: 4,
  },
  thumbnailImg: {
    width: 40,
    height: 40,
    objectFit: 'cover',
    borderRadius: 4,
  },
  imageButton: {
    display: 'flex',
    justifyContent: 'flex-start',
    width: 40,
    height: 40,
    overflow: 'hidden',
    padding: 0,
    borderRadius: 4,
  },
}));

interface IPContentDisplayValueProps {
  item: IPContent;
}

const IpContentDisplayValue = ({ item }: IPContentDisplayValueProps) => {
  const { classes } = useStyles();
  const { translate } = useTranslation();
  const [open, setOpen] = useState(false);

  const openModal = () => setOpen(true);
  const closeModal = () => setOpen(false);

  switch (item.contentType) {
    case IPContentContentTypeEnum.Text:
      return item.contentValue;
    case IPContentContentTypeEnum.Image:
    case IPContentContentTypeEnum.Asset: {
      if (item.contentValue === undefined) {
        return '';
      }
      const assetId = parseInt(item.contentValue, 10);
      // Trademark image content can carry a "name" that is surfaced upon hover
      const thumbnailTooltip = item.trademarkContent ? (item.imageCaption ?? '') : '';
      const thumbnail = (
        <div className={classes.imageContainer}>
          <Button
            onClick={(event) => {
              event.stopPropagation();
              openModal();
            }}
            className={classes.imageButton}>
            <Thumbnail2d
              targetId={assetId}
              type={ThumbnailTypes.assetThumbnail}
              alt={translate('Label.IpContentThumbnail')}
              returnPolicy={ReturnPolicy.PlaceHolder}
              includeBackground={false}
              containerClass={classes.thumbnailContainer}
              imgClassName={classes.thumbnailImg}
              size={AssetThumbnailSize._110x110}
            />
          </Button>
          <ThumbnailViewIpFamilyDetailsModal open={open} onClose={closeModal} assetId={assetId} />
        </div>
      );
      // Only wrap in a Tooltip for trademark content; keep non-trademark rendering unchanged
      return thumbnailTooltip ? <Tooltip title={thumbnailTooltip}>{thumbnail}</Tooltip> : thumbnail;
    }
    case undefined:
    default:
      return '';
  }
};

// Assets that are not images and trademarks should not be editable
const isEditable = (item: IPContent) =>
  item.status === IPContentStatusEnum.Rejected &&
  !item.trademarkContent &&
  (item.contentType !== IPContentContentTypeEnum.Asset ||
    item.robloxAssetType === SupportedRobloxAssetTypeEnum.Image);

interface IpFamilyMatchesLibraryProps {
  ipFamilyId: string;
}

const IpFamilyMatchesLibrary = ({ ipFamilyId }: IpFamilyMatchesLibraryProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [itemToArchive, setItemToArchive] = useState<IPContent | null>(null);
  const [reasonDialogOpen, setReasonDialogOpen] = useState(false);
  const [rejectedIpContent, setRejectedIpContent] = useState<IPContent | null>(null);
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState(false);
  const [selectedIpContent, setSelectedIpContent] = useState<IPContent | null>(null);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);

  const { classes } = useStyles();

  const { enqueueErrorSnackbar } = useIpSnackbar();

  const archiveIpContentMutation = useArchiveIpContentMutation();
  const { onPageChange, pageToken, pagination } = useCursorPagination();
  const ipContentsReq = useListIpContentsByFamilyQuery({
    ipFamilyId,
    pageSize: pagination.pageSize,
    pageToken: pageToken ?? '',
  });
  const { paginationProps } = usePaginationProps(
    ipContentsReq.data?.nextPageToken,
    pagination.pageIndex,
    onPageChange,
    ipContentsReq.isPlaceholderData,
  );

  const getIpContentTypeText = (item: IPContent): string => {
    const key = getIpContentTypeTranslationKey(item);
    return key ? translate(key) : '';
  };

  const getLocaleText = (item: IPContent): string => {
    if (item.trademarkContent) {
      return translate('Label.NotApplicable');
    }
    switch (item.contentType) {
      case IPContentContentTypeEnum.Text:
        return item.locale ? translate(getTranslationKeyFromLocale(item.locale)) : '';
      case IPContentContentTypeEnum.Asset:
      case IPContentContentTypeEnum.Image:
        // TODO: [CDS-894] Check copy (kzhou)
        return translate('Label.NotApplicable');
      case undefined:
      default:
        return '';
    }
  };

  const handleArchiveItem = async () => {
    if (itemToArchive) {
      try {
        await archiveIpContentMutation.mutateAsync({ ipContentId: itemToArchive.id ?? '' });
        setItemToArchive(null);
      } catch {
        enqueueErrorSnackbar();
      }
    }
  };

  const openArchiveConfirmDialog = (item: IPContent) => {
    setItemToArchive(item);
  };

  const closeConfirmDialog = () => {
    setItemToArchive(null);
  };

  const openEditDrawer = (item: IPContent) => {
    setEditDrawerOpen(true);
    setSelectedIpContent(item);
  };

  if (ipContentsReq.error) {
    return <IpLoadError error={ipContentsReq.error} />;
  }

  if (!ipContentsReq.data) {
    return <CircularProgress />;
  }

  const { ipContents } = ipContentsReq.data;

  const header = (
    <div className='flex justify-between items-start gap-large width-full padding-bottom-large'>
      <p className='text-body-medium content-default margin-none max-width-[640px]'>
        {tPendingTranslation(
          'Matches library a list of keywords, files, and creations that represent your intellectual property. These will be used as a reference to regularly detect creations that match your IP across Roblox. You can either send claims or license offers to these matching creations.',
          'Description on the Matches Library tab of the IP family details page',
          translationKey('Description.MatchesLibrary', TranslationNamespace.RightsPortal),
        )}
      </p>
      {ipContents.length > 0 && (
        <Button
          variant='contained'
          color='secondary'
          href={IP_CONTENTS_CREATE_HREF(ipFamilyId)}
          component={NextLink}
          className='shrink-0'>
          <span>{translate('Action.AddIp')}</span>
        </Button>
      )}
    </div>
  );

  return ipContents.length === 0 ? (
    <Grid item>
      {header}
      <EmptyStateBorder>
        <EmptyState
          title={translate('Heading.BuildIP')}
          size='large'
          description={translate('Description.BuildIP')}>
          <Button
            component={NextLink}
            href={IP_CONTENTS_CREATE_HREF(ipFamilyId)}
            color='primaryBrand'
            variant='contained'>
            {translate('Action.AddIp')}
          </Button>
        </EmptyState>
      </EmptyStateBorder>
    </Grid>
  ) : (
    <Grid item>
      {header}
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>{translate('Label.IP')}</TableCell>
              <TableCell>{translate('Label.Status')}</TableCell>
              <TableCell>{translate('Label.Type')}</TableCell>
              <TableCell>{translate('Label.Locale')}</TableCell>
              <TableCell />
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {ipContents.map((item) => (
              <IpTableRow
                key={item.id}
                className={classes.row}
                onActivate={() => {
                  setSelectedIpContent(item);
                  setDetailsDrawerOpen(true);
                }}>
                <TableCell>
                  <IpContentDisplayValue item={item} />
                </TableCell>
                <TableCell>
                  <Grid container alignItems='left' direction='column'>
                    <Grid item>
                      <IpContentStatusChip status={item.status} />
                    </Grid>
                    {item.status === IPContentStatusEnum.Rejected && item.statusReason && (
                      <Grid item>
                        <LinkButton
                          className={classes.linkButton}
                          onClick={(event) => {
                            setRejectedIpContent(item);
                            setReasonDialogOpen(true);
                            event.stopPropagation();
                          }}>
                          {translate('Label.ViewRejectReason')}
                        </LinkButton>
                        <IpContentRejectReasonModal
                          ipContent={rejectedIpContent}
                          reason={item.statusReason}
                          dialogOpen={reasonDialogOpen}
                          onDialogClose={() => {
                            setReasonDialogOpen(false);
                            setRejectedIpContent(null);
                          }}
                        />
                      </Grid>
                    )}
                  </Grid>
                </TableCell>
                <TableCell>{getIpContentTypeText(item)}</TableCell>
                <TableCell>{getLocaleText(item)}</TableCell>
                <TableCell className={classes.actionCell}>
                  {isEditable(item) && (
                    <Tooltip title={translate('Action.Edit')}>
                      <IconButton
                        aria-label={translate('Action.Edit')}
                        color='secondary'
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditDrawer(item);
                        }}>
                        <EditIcon />
                      </IconButton>
                    </Tooltip>
                  )}
                </TableCell>
                <TableCell className={classes.actionCell}>
                  {canArchiveIpContent(item) && (
                    <Tooltip title={translate('Action.Archive')}>
                      <IconButton
                        aria-label={translate('Action.Archive')}
                        color='secondary'
                        onClick={(e) => {
                          e.stopPropagation();
                          openArchiveConfirmDialog(item);
                        }}>
                        <ArchiveIcon />
                      </IconButton>
                    </Tooltip>
                  )}
                </TableCell>
              </IpTableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Pagination {...paginationProps} />
      {itemToArchive && (
        <ArchiveIpContentModal
          itemToArchive={itemToArchive}
          onClose={closeConfirmDialog}
          onArchive={() => {
            void handleArchiveItem();
          }}
        />
      )}
      <IpContentDetailsDrawer
        ipContent={selectedIpContent}
        open={detailsDrawerOpen || editDrawerOpen}
        defaultMode={editDrawerOpen ? 'edit' : 'view'}
        onClose={() => {
          if (editDrawerOpen) {
            setEditDrawerOpen(false);
          } else {
            setDetailsDrawerOpen(false);
          }
          setSelectedIpContent(null);
        }}
      />
    </Grid>
  );
};

export default IpFamilyMatchesLibrary;
