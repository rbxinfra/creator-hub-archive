import type { FunctionComponent } from 'react';
import { Skeleton } from '@rbx/foundation-ui';

const FinanceActionSkeleton: FunctionComponent = () => (
  <Skeleton variant='Rectangle' isAnimated className='width-full height-1000' />
);

export default FinanceActionSkeleton;
