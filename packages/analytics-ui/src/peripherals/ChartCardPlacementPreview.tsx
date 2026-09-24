import React, { type ComponentPropsWithoutRef, type FC } from 'react';
import { useTheme } from '@rbx/ui';

/** Shared appearance for resize and reorder landing areas; callers supply their placement. */
const ChartCardPlacementPreview: FC<ComponentPropsWithoutRef<'div'>> = ({
  className = '',
  style,
  ...props
}) => {
  const theme = useTheme();

  return (
    <div
      {...props}
      aria-hidden='true'
      className={`pointer-events-none bg-[rgba(59,130,246,0.14)] stroke-standard [border-style:dashed] [border-color:rgba(59,130,246,0.65)] ${className}`}
      // ChartCard uses WebBlox's themed radius, which differs from Foundation's radius scale.
      style={{ ...style, ...theme.border.radius.large }}
    />
  );
};

export default ChartCardPlacementPreview;
