import type { FC } from 'react';
import { Skeleton } from '@rbx/foundation-ui';

const LOADING_ROW_COUNT = 5;

const AudienceReachV3Loading: FC = () => (
  <div className='flex flex-col gap-large' data-testid='audience-reach-v3-loading'>
    <Skeleton variant='Text' width='40%' height={24} />
    <Skeleton variant='Text' width='70%' height={16} />
    {Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
      <Skeleton key={index} variant='Rectangle' width='100%' height={64} />
    ))}
  </div>
);

export default AudienceReachV3Loading;
