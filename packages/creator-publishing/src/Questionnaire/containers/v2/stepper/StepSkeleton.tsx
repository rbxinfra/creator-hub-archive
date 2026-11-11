import type { FunctionComponent } from 'react';
import React from 'react';
import { Skeleton, clsx } from '@rbx/foundation-ui';

interface StepSkeletonProps {
  /** Sizes the block. */
  className: string;
}

/** A Foundation skeleton at Figma's 8px radius; the Skeleton's own `radius-small` beats a plain class. */
const StepSkeleton: FunctionComponent<StepSkeletonProps> = ({ className }) => (
  <Skeleton className={clsx('!radius-medium', className)} />
);

export default StepSkeleton;
