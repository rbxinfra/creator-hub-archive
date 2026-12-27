import React from 'react';
import { useRouter } from 'next/router';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import ViewIncomingClaimItem from './ViewIncomingClaimItem';
import ViewMyClaimItem from './ViewMyClaimItem';

export enum ClaimPages {
  ByMe = 'ByMe',
  AgainstMe = 'AgainstMe',
}

// ViewClaimItemContainer displays the claim item detail page
const ViewClaimItemContainer = () => {
  const router = useRouter();
  const { account } = useCurrentAccountContext();
  const { caseId, claimItemId: claimItemIdParam } = router.query;
  const claimId = typeof caseId === 'string' ? caseId : '';
  const claimItemId = typeof claimItemIdParam === 'string' ? claimItemIdParam : '';

  const [{ claim }] = useQueryParams(['claim']);

  if (!account) {
    return <PageLoading />;
  }

  switch (claim) {
    case ClaimPages.ByMe:
      return <ViewMyClaimItem account={account} claimId={claimId} claimItemId={claimItemId} />;
    case ClaimPages.AgainstMe:
      return (
        <ViewIncomingClaimItem account={account} claimId={claimId} claimItemId={claimItemId} />
      );
    case null:
    case undefined:
    default:
      return <PageNotFound />;
  }
};

export default ViewClaimItemContainer;
