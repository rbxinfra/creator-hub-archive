import type { FunctionComponent } from 'react';
import { Skeleton } from '@rbx/foundation-ui';

/*
  Each skeleton carries the typography token of the text it stands in for, so `1lh`
  resolves to that text's line height and the card does not shift when data lands.
  Sizes go through props because the Text variant sets an inline height and width.
*/
const LINE_HEIGHT = '1lh';

export const AvailableBalanceSkeleton: FunctionComponent = () => (
  <Skeleton
    variant='Text'
    isAnimated
    width='var(--size-3000)'
    height={LINE_HEIGHT}
    className='text-heading-large'
    data-testid='available-balance-skeleton'
  />
);
