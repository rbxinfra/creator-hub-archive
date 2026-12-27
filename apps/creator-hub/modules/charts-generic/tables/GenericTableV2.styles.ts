import type { CSSProperties } from 'react';
import type { TableColumnConfig } from './types/GenericColumnType';
import { TableCellBackgroundColor } from './types/TableCellBackgroundColor';

export const tableClasses = {
  tableLayout: '[table-layout:fixed] scroll-x',
  withColumnDivider:
    'medium:[border-top-width:var(--stroke-standard)] medium:[border-top-style:solid] stroke-default medium:[&_tr>td]:[border-right-width:var(--stroke-standard)] medium:[&_tr>td]:[border-right-style:solid] medium:[&_th]:[border-right-width:var(--stroke-standard)] medium:[&_th]:[border-right-style:solid] [&_td]:stroke-default [&_th]:stroke-default',
  stickyFirstCellInRow:
    'medium:max-[1520.95px]:[&_tr>td:first-of-type]:sticky medium:max-[1520.95px]:[&_tr>td:first-of-type]:left-[0px] medium:max-[1520.95px]:[&_tr>td:first-of-type]:bg-surface-0 medium:max-[1520.95px]:[&_tr>td:first-of-type]:[z-index:10] medium:max-[1520.95px]:[&_tr>td:first-of-type]:[box-shadow:4px_0px_2px_-2px_rgba(0,0,0,0.7)] medium:max-[1520.95px]:[&_tr>td:first-of-type]:[border-right-width:0]',
  stickyLastCellInRow:
    '[&_tr>td:last-of-type]:sticky [&_tr>td:last-of-type]:right-[0px] [&_tr>td:last-of-type]:[z-index:10] [&_tr>td:last-of-type]:[box-shadow:4px_0px_2px_-2px_rgba(0,0,0,0.7)]',
  tableContainerBorder:
    'medium:radius-large medium:stroke-standard stroke-default medium:max-[1520.95px]:[border-right-width:0]',
  reorderableTableFrame: 'relative width-full',
  reorderableTableFrameBorder:
    "medium:after:radius-large medium:after:stroke-standard after:stroke-default after:bottom-[0px] after:[box-sizing:border-box] after:[--tw-content:''] after:left-[0px] after:pointer-events-none after:absolute after:right-[0px] after:top-[var(--size-300)] medium:max-[1520.95px]:after:[border-right-width:0]",
  reorderableTableContainer: 'scroll-x padding-top-medium',
  tabbedTableContainer:
    'medium:[border-top-left-radius:0] medium:[border-top-right-radius:0] medium:after:[border-top-left-radius:0] medium:after:[border-top-right-radius:0]',
  disabledRow: 'opacity-[0.5]',
};

const backgroundColors: Record<TableCellBackgroundColor, string> = {
  [TableCellBackgroundColor.Positive]: 'var(--color-system-success)',
  [TableCellBackgroundColor.Negative]: 'var(--color-system-alert)',
  [TableCellBackgroundColor.Progression]: 'var(--color-system-emphasis)',
  [TableCellBackgroundColor.Highlight]: 'var(--color-surface-100)',
};

export const formatFoundationHeaderBackgroundStyle = <TColumnKey extends string | number>(
  config: TableColumnConfig<TColumnKey>,
): CSSProperties | undefined =>
  config.headerBackground
    ? { background: backgroundColors[config.headerBackground.color] }
    : undefined;
