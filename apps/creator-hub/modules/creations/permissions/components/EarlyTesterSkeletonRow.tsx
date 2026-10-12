import type { FC } from 'react';
import { Skeleton, TableCell, TableRow } from '@rbx/foundation-ui';

const EarlyTesterSkeletonRow: FC = () => (
  <TableRow>
    <TableCell className='padding-small'>
      <Skeleton variant='Circle' width={48} height={48} />
    </TableCell>
    <TableCell className='width-full !padding-x-none'>
      <Skeleton variant='Text' width={160} height={20} />
      <div className='padding-top-xxsmall'>
        <Skeleton variant='Text' width={96} height={16} />
      </div>
    </TableCell>
    <TableCell />
  </TableRow>
);

export default EarlyTesterSkeletonRow;
