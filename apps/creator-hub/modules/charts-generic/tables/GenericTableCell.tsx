import type { ForwardRefRenderFunction, ReactNode } from 'react';
import React, { forwardRef } from 'react';
import type { TTableCellProps } from '@rbx/foundation-ui';
import { clsx, TableCell } from '@rbx/foundation-ui';
import type { TableCellAlignment } from './GenericTableCell.styles';
import {
  CompactTableQuery,
  foundationCellAlignment,
  useTableMediaQuery,
} from './GenericTableCell.styles';

export type GenericTableCellProps = Omit<TTableCellProps, 'align'> & {
  align?: TableCellAlignment;
  mobileLabel?: ReactNode;
  stickLeft?: boolean;
  'data-testid'?: string;
};

const GenericTableCell: ForwardRefRenderFunction<HTMLTableCellElement, GenericTableCellProps> = (
  props,
  ref,
) => {
  const isCompactView = useTableMediaQuery(CompactTableQuery);
  const { mobileLabel, children, className, align, stickLeft: _stickLeft, ...otherProps } = props;
  const cellClasses = clsx(
    '![word-break:break-word] !text-align-y-center !padding-y-large',
    className,
  );
  const mobileClasses =
    'flex flex-row !stroke-none !padding-y-small !padding-x-large items-start !height-[auto]';

  if (isCompactView) {
    // Desktop dimensions and alignment do not apply to label/value blocks.
    if (!mobileLabel) {
      return (
        <TableCell
          className={clsx(cellClasses, mobileClasses, 'bg-action-standard radius-medium')}
          ref={ref}
          data-testid={otherProps['data-testid']}>
          <div className='text-label-medium ![font-weight:var(--font-weight-700)] width-full'>
            {children}
          </div>
        </TableCell>
      );
    }
    return (
      <TableCell
        className={clsx(cellClasses, mobileClasses)}
        ref={ref}
        data-testid={otherProps['data-testid']}>
        <div className='[flex:1]'>{mobileLabel}</div>
        <div className='[flex:1] text-align-x-right max-width-[80%]'>{children}</div>
      </TableCell>
    );
  }

  return (
    <TableCell
      {...otherProps}
      align={foundationCellAlignment(align)}
      className={clsx(
        cellClasses,
        align === 'justify' && '![text-align:justify]',
        align === 'inherit' && '![text-align:inherit]',
      )}
      ref={ref}>
      {children}
    </TableCell>
  );
};

export default forwardRef(GenericTableCell);
