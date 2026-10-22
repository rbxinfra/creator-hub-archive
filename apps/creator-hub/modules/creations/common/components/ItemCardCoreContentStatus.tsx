import type { FunctionComponent } from 'react';
import React from 'react';
import { Skeleton } from '@rbx/ui';
import ReachStatusBadge, { type ReachStatus } from './ReachStatusBadge';

export interface ItemCardCoreContentStatusProps {
  isLoading: boolean;
  reachStatus?: ReachStatus | null;
}

const ItemCardCoreContentStatus: FunctionComponent<
  React.PropsWithChildren<ItemCardCoreContentStatusProps>
> = ({ isLoading, reachStatus }) => {
  if (isLoading) {
    return <Skeleton width='50%' />;
  }

  return (
    <span className='padding-top-xsmall'>
      <ReachStatusBadge reachStatus={reachStatus} />
    </span>
  );
};

export default ItemCardCoreContentStatus;
