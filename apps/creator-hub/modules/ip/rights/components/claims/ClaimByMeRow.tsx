import React from 'react';
import { useRouter } from 'next/router';
import type { ClaimItem } from '@rbx/client-rights/v1';
import { ClaimItemDiscoveredFromEnum } from '@rbx/client-rights/v1';
import { useTranslation, withTranslation } from '@rbx/intl';
import { makeStyles, TableCell, TableRow, Tooltip, Typography } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import getOriginalTrademarkId from '../../helpers/getOriginalTrademarkId';
import { ClaimContentRole } from '../../types/types';
import { VIEW_CLAIM_ITEM_HREF } from '../../urls';
import { ClaimPages } from '../claimItem/ViewClaimItemContainer';
import StatusRow from '../claimsAgainstContent/StatusRow';
import ClaimItemContentGrid from '../common/ClaimItemContentGrid';
import SnapshotContentGrid from '../common/SnapshotContentGrid';
import TrademarkContentGridById from '../common/TrademarkContentGridById';

const useStyles = makeStyles()((theme) => ({
  tableRow: {
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: theme.palette.actionV2.secondary.containedHoverFocus,
      color: theme.palette.actionV2.primary.containedHoverFocus,
    },
  },
}));

// ClaimByMeRow is a table row that displays a C&D Claim filed by me.
const ClaimByMeRow = ({ claim }: { claim: ClaimItem }) => {
  const router = useRouter();
  const { ready, translate } = useTranslation();
  const {
    classes: { tableRow },
  } = useStyles();
  if (!ready) {
    return null;
  }
  const MAX_CLAIM_ID_LENGTH = 8; // first section of a uuid
  const shortenedId = (claim.id?.replaceAll('-', '') ?? '').slice(0, MAX_CLAIM_ID_LENGTH);

  const viewClaimItemURL = VIEW_CLAIM_ITEM_HREF(claim.claimId || '', claim.id || '');
  // The whole table row is clickable, and a <tr> cannot be rendered as a link.
  const handleRowClick = () => {
    void router.push({ pathname: viewClaimItemURL, query: { claim: ClaimPages.ByMe } });
  };

  let claimContentGrid: React.ReactNode;
  if (claim.discoveredFrom === ClaimItemDiscoveredFromEnum.Snapshot) {
    claimContentGrid = <SnapshotContentGrid claim={claim} />;
  } else {
    claimContentGrid = (
      <ClaimItemContentGrid claimItem={claim} role={ClaimContentRole.Infringing} />
    );
  }

  const originalTrademarkId = getOriginalTrademarkId(claim);
  let originalContentGrid: React.ReactElement;
  if (!claim.content) {
    originalContentGrid = (
      <Typography variant='body2'>{translate('Label.NoOriginalContent')}</Typography>
    );
  } else if (originalTrademarkId !== undefined) {
    originalContentGrid = (
      <TrademarkContentGridById
        accountId={claim.accountId ?? ''}
        trademarkId={originalTrademarkId}
        enabled={!!claim.accountId}
      />
    );
  } else {
    originalContentGrid = (
      <ClaimItemContentGrid claimItem={claim} role={ClaimContentRole.Original} isMyCreation />
    );
  }

  return (
    <TableRow key={claim.id ?? ''} className={tableRow} onClick={handleRowClick}>
      <TableCell>{claimContentGrid}</TableCell>
      <TableCell>{originalContentGrid}</TableCell>
      <TableCell>
        <StatusRow claimItem={claim} />
      </TableCell>
      <TableCell>
        <Tooltip arrow placement='bottom' title={claim.id}>
          <Typography noWrap variant='body1'>
            {shortenedId}
          </Typography>
        </Tooltip>
      </TableCell>
      <TableCell>
        <Typography>{claim.createdAt?.toLocaleDateString()}</Typography>
      </TableCell>
      <TableCell>
        <Typography>{claim.updatedAt?.toLocaleDateString()}</Typography>
      </TableCell>
    </TableRow>
  );
};

export default withTranslation(ClaimByMeRow, [TranslationNamespace.RightsPortal]);
