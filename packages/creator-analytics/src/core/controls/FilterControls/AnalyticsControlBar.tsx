import React, { type FC, type ReactNode } from 'react';
import { clsx } from '../FoundationLikeMultiSelect/FoundationLikeShared';

export type AnalyticsControlBarProps = {
  readonly leftSideControls?: readonly ReactNode[];
  readonly rightSideControls?: readonly ReactNode[];
  readonly row2Controls?: readonly ReactNode[];
  readonly filterChips?: ReactNode;
  readonly className?: string;
};

export const AnalyticsControlBar: FC<AnalyticsControlBarProps> = ({
  leftSideControls,
  rightSideControls,
  row2Controls,
  filterChips,
  className,
}) => {
  const hasLeft = Boolean(leftSideControls && leftSideControls.length > 0);
  const hasRight = Boolean(rightSideControls && rightSideControls.length > 0);
  const hasRow2 = Boolean(row2Controls && row2Controls.length > 0);

  if (!hasLeft && !hasRight && !hasRow2 && !filterChips) {
    return null;
  }

  return (
    <div className={clsx('flex flex-col gap-large padding-y-large', className)}>
      {(hasLeft || hasRight) && (
        <div className='flex wrap items-end justify-between gap-large'>
          {hasLeft ? (
            <div className='flex wrap items-end gap-large'>{leftSideControls}</div>
          ) : (
            <div />
          )}
          {hasRight ? (
            <div className='flex wrap items-end justify-end gap-large'>{rightSideControls}</div>
          ) : null}
        </div>
      )}
      {hasRow2 ? <div className='flex wrap items-end gap-large'>{row2Controls}</div> : null}
      {filterChips != null ? <span className='[display:contents]'>{filterChips}</span> : null}
    </div>
  );
};

export default AnalyticsControlBar;
