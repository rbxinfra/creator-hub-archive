import type { FunctionComponent } from 'react';
import React from 'react';
import { Skeleton } from '@rbx/ui';
import ReachStatusBadge, { type ReachStatus } from './ReachStatusBadge';

export interface ItemCardCoreContentStatusProps {
  isLoading: boolean;
  reachStatus?: ReachStatus | null;
  universeId?: number;
}

const ItemCardCoreContentStatus: FunctionComponent<
  React.PropsWithChildren<ItemCardCoreContentStatusProps>
> = ({ isLoading, reachStatus, universeId }) => {
  if (isLoading) {
    return <Skeleton width='50%' />;
  }

  return (
    <span className='padding-top-xsmall'>
      <ReachStatusBadge reachStatus={reachStatus} universeId={universeId} />
    </span>
  );
};

export default ItemCardCoreContentStatus;
