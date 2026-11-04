import type { ForwardRefRenderFunction } from 'react';
import React, { forwardRef } from 'react';
import type { TTableRowProps } from '@rbx/foundation-ui';
import { clsx, TableRow } from '@rbx/foundation-ui';

type GenericTableRowProps = TTableRowProps & {
  hover?: boolean;
  selected?: boolean;
};

const GenericTableRow: ForwardRefRenderFunction<HTMLTableRowElement, GenericTableRowProps> = (
  { children, className, hover, selected, ...otherProps },
  ref,
) => (
  <TableRow
    {...otherProps}
    isHoverable={hover}
    isSelected={selected}
    className={clsx(
      'max-[600.95px]:flex max-[600.95px]:flex-col max-[600.95px]:width-full max-[600.95px]:margin-bottom-small',
      hover &&
        '[&_.action-icons.hover-hide]:opacity-[0] [&:hover_.action-icons.hover-hide]:opacity-[1] [&:hover>td:last-of-type]:![background:linear-gradient(var(--color-state-hover),var(--color-state-hover)),var(--color-surface-0)]',
      // Secondary cell text (see `hoverSubText`) that is only shown while the row is hovered or focused.
      hover &&
        '[&_[data-row-hover-reveal]]:opacity-[0] [&_[data-row-hover-reveal]]:transition-opacity [&_[data-row-hover-reveal]]:duration-[120ms] [&_[data-row-hover-reveal]]:ease-[ease] [&:hover_[data-row-hover-reveal]]:opacity-[1] [&:focus-within_[data-row-hover-reveal]]:opacity-[1]',
      selected &&
        '![background:linear-gradient(var(--color-state-hover),var(--color-state-hover)),var(--color-surface-0)]',
      className,
    )}
    ref={ref}>
    {children}
  </TableRow>
);

export default forwardRef(GenericTableRow);
