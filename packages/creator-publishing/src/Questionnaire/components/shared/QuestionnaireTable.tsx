import type { FunctionComponent, PropsWithChildren } from 'react';
import React from 'react';
import { clsx, Table, TableCell, TableHeaderCell } from '@rbx/foundation-ui';

/**
 * Framed Foundation table styled to match the questionnaire's legacy WebBlox tables: transparent
 * background (Foundation's wrapper defaults to `bg-surface-100`), equal-width columns, emphasis
 * text color, and 16px cell padding on every side.
 *
 * Columns never shrink below 96px. With `table-layout: fixed`, the equal header-cell widths only
 * take effect when the container is narrower than their sum (many preview policy columns, narrow
 * Studio WebViews, high zoom); the table then scrolls horizontally inside its frame instead of
 * clipping or crushing cell text. Wider containers still split the space evenly.
 *
 * `hasFixedWidthColumns` raises that minimum to Figma's 237px. The embedded preview sets it only on
 * tables of three or more columns other than the Summary, which then scroll once they don't fit;
 * its two-column tables keep splitting the width evenly.
 */
// Cell text wraps instead of overflowing into the next column (or being clipped by the framed
// wrapper) at narrow widths, high zoom, and in long translations, breaking between letters only
// when a single word is still wider than its column. `overflow-wrap: anywhere` needs Safari 15.4 /
// Chrome 80; `word-break: break-word` gives the same result in the older Studio WebViews we support
// (Safari 12, Chrome 64).
export const BREAK_LONG_WORDS_CLASS_NAME = '[overflow-wrap:anywhere] [word-break:break-word]';

/** Body text for questionnaire table cells; Studio's WebView uses the smaller size. */
export const QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME =
  'text-body-medium [.studio-webview_&]:text-body-small';

type QuestionnaireTableProps = PropsWithChildren<{
  'aria-label'?: string;
  hasFixedWidthColumns?: boolean;
}>;

export const QuestionnaireTable: FunctionComponent<QuestionnaireTableProps> = ({
  children,
  'aria-label': ariaLabel,
  hasFixedWidthColumns = false,
}) => (
  // The descendant selector outranks the header cells' own `width-2400`.
  <div
    className={clsx(
      'width-full [&>div]:bg-none [&>div]:!scroll-x',
      hasFixedWidthColumns && '[&_th]:width-[237px]',
    )}>
    <Table variant='Framed' size='Small' className='[table-layout:fixed]' aria-label={ariaLabel}>
      {children}
    </Table>
  </div>
);

export const QuestionnaireTableHeaderCell: FunctionComponent<PropsWithChildren> = ({
  children,
}) => (
  // `!` is needed to beat the header cell's own `padding-y-small`, which Tailwind emits later.
  // Foundation wraps header labels in a `text-truncate-end` span that clips them with an ellipsis
  // and no tooltip; turn that off so long labels (narrow Studio widths, translations) wrap instead.
  // Labels also hyphenate per the document `lang` (`-webkit-` prefixed by the hosts' autoprefixer).
  <TableHeaderCell className='width-2400 !padding-y-large [&_.text-truncate-end]:text-truncate-none'>
    <span
      className={`text-label-medium [.studio-webview_&]:text-title-small content-emphasis [hyphens:auto] ${BREAK_LONG_WORDS_CLASS_NAME}`}>
      {children}
    </span>
  </TableHeaderCell>
);

// Foundation body cells set a minimum row height but no vertical padding; stacked content such as
// descriptor lists needs the legacy padding so it doesn't touch the row dividers.
export const QuestionnaireTableCell: FunctionComponent<PropsWithChildren<{ colSpan?: number }>> = ({
  children,
  colSpan,
}) => (
  <TableCell
    colSpan={colSpan}
    className={`padding-y-large content-emphasis ${BREAK_LONG_WORDS_CLASS_NAME}`}>
    {children}
  </TableCell>
);
