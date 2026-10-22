import React from 'react';
import type { TTableRowProps } from '@rbx/ui';
import { TableRow, makeStyles } from '@rbx/ui';

const useStyles = makeStyles()((theme) => ({
  row: {
    transition: 'background-color 0.2s',
    '&:hover': {
      backgroundColor: theme.palette.states.hover,
    },
  },
  clickableRow: {
    cursor: 'pointer',
    '&:focus-visible': {
      outline: `2px solid ${theme.palette.components.input.outlined.focusBorder}`,
      outlineOffset: -2,
    },
  },
  selectedRow: {
    backgroundColor: theme.palette.states.selected,
    '&:hover': {
      backgroundColor: theme.palette.states.selected,
    },
  },
}));

interface IpTableRowProps extends Omit<TTableRowProps, 'onClick' | 'onKeyDown'> {
  onActivate?: () => void;
  isInteractive?: boolean;
  isSelected?: boolean;
}

/**
 * A table row component that can be made clickable by providing an onActivate prop.
 * Standalone activatable rows handle keyboard input directly. Linked rows pass isInteractive and
 * delegate keyboard input to their focusable native link instead of adding a second tab stop.
 */
const IpTableRow: React.FC<IpTableRowProps> = ({
  onActivate,
  isInteractive,
  isSelected,
  children,
  className,
  ...props
}) => {
  const { classes, cx } = useStyles();

  const handleClick = () => {
    if (onActivate) {
      onActivate();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTableRowElement>) => {
    if (onActivate && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      onActivate();
    }
  };

  const isRowInteractive = onActivate !== undefined || isInteractive === true;
  const rowClassName = cx(
    classes.row,
    isRowInteractive && classes.clickableRow,
    isSelected && classes.selectedRow,
    className,
  );

  return (
    <TableRow
      className={rowClassName}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={onActivate && !isInteractive ? 0 : undefined}
      data-ip-table-row-activatable={isRowInteractive ? true : undefined}
      {...props}>
      {children}
    </TableRow>
  );
};

export default IpTableRow;
