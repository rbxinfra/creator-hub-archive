import React, { type ComponentPropsWithoutRef, type FC } from 'react';

/** Shared appearance for resize and reorder landing areas; callers supply their placement. */
const ChartCardPlacementPreview: FC<ComponentPropsWithoutRef<'div'>> = ({
  className = '',
  ...props
}) => {
  return (
    <div
      {...props}
      aria-hidden='true'
      className={`pointer-events-none radius-[var(--size-300)] bg-[rgba(59,130,246,0.14)] stroke-standard [border-style:dashed] [border-color:rgba(59,130,246,0.65)] ${className}`}
    />
  );
};

export default ChartCardPlacementPreview;
