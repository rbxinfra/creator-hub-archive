import type { ReorderAnimationItems, ReorderPosition } from './tableColumnReorderAnimation';

const GHOST_STRIPPED_ATTRIBUTES = [
  'data-table-column-key',
  'data-table-reorder-header',
  'data-table-column-card-key',
  'data-testid',
  'id',
  'width',
];

export type ColumnDragGhost = {
  readonly element: HTMLElement;
  readonly width: number;
};

const stripGhostAttributes = (ghost: HTMLElement) => {
  GHOST_STRIPPED_ATTRIBUTES.forEach((attribute) => {
    ghost.removeAttribute(attribute);
    ghost.querySelectorAll(`[${attribute}]`).forEach((element) => {
      element.removeAttribute(attribute);
    });
  });
};

/**
 * Header cell plus every cell in each reorderable column, in rendered order.
 * Cells from tables nested in expanded rows are excluded.
 */
export const getTableColumnReorderItems = (
  container: HTMLElement,
  columnKeys: readonly string[],
): ReorderAnimationItems => {
  const table = container.querySelector('table');
  const headers = new Map<string, HTMLElement>();
  const cellsByKey = new Map<string, HTMLElement[]>();
  container.querySelectorAll<HTMLElement>('[data-table-column-key]').forEach((cell) => {
    const columnKey = cell.dataset.tableColumnKey;
    if (columnKey === undefined || cell.closest('table') !== table) {
      return;
    }
    if (cell.hasAttribute('data-table-reorder-header')) {
      headers.set(columnKey, cell);
    }
    const cells = cellsByKey.get(columnKey);
    if (cells) {
      cells.push(cell);
    } else {
      cellsByKey.set(columnKey, [cell]);
    }
  });
  return new Map(
    columnKeys.flatMap((columnKey) => {
      const header = headers.get(columnKey);
      return header
        ? [[columnKey, { measure: header, targets: cellsByKey.get(columnKey) ?? [] }]]
        : [];
    }),
  );
};

const getCellAtColumn = (row: HTMLTableRowElement, columnIndex: number) => {
  let column = 0;
  for (const cell of Array.from(row.cells)) {
    if (column === columnIndex) {
      return cell.colSpan === 1 ? cell : null;
    }
    column += cell.colSpan;
    if (column > columnIndex) {
      return null;
    }
  }
  return null;
};

/**
 * Clones every cell in the header cell's column into a single-column table so
 * the drag ghost renders with the real cell markup, padding, and alignment.
 */
export const createTableColumnDragGhost = (
  headerCell: Element | undefined,
): ColumnDragGhost | null => {
  if (!(headerCell instanceof HTMLTableCellElement)) {
    return null;
  }
  const headerRow = headerCell.parentElement;
  const table = headerCell.closest('table');
  if (!(headerRow instanceof HTMLTableRowElement) || !table) {
    return null;
  }
  const columnIndex = Array.from(headerRow.cells)
    .slice(0, headerCell.cellIndex)
    .reduce((column, cell) => column + cell.colSpan, 0);
  const { width } = headerCell.getBoundingClientRect();

  const ghostTable = document.createElement('table');
  ghostTable.style.borderCollapse = 'collapse';
  ghostTable.style.tableLayout = 'fixed';
  ghostTable.style.width = `${width}px`;
  const sections = [table.tHead, ...Array.from(table.tBodies), table.tFoot].filter(
    (section): section is HTMLTableSectionElement => section !== null,
  );
  sections.forEach((section) => {
    const ghostSection = section.cloneNode(false);
    Array.from(section.rows).forEach((row) => {
      const ghostRow = row.cloneNode(false);
      if (!(ghostRow instanceof HTMLTableRowElement)) {
        return;
      }
      ghostRow.style.height = `${row.getBoundingClientRect().height}px`;
      const cell = getCellAtColumn(row, columnIndex);
      const ghostCell = cell ? cell.cloneNode(true) : document.createElement('td');
      if (ghostCell instanceof HTMLElement) {
        ghostCell.style.opacity = '';
      }
      ghostRow.append(ghostCell);
      ghostSection.appendChild(ghostRow);
    });
    ghostTable.append(ghostSection);
  });
  ghostTable.querySelectorAll('[data-table-column-drag-handle]').forEach((handle) => {
    handle.remove();
  });
  stripGhostAttributes(ghostTable);
  return { element: ghostTable, width };
};

/** Clones a list item (e.g. a configurator column card) at its current width. */
export const createElementDragGhost = (element: Element | undefined): ColumnDragGhost | null => {
  if (!(element instanceof HTMLElement)) {
    return null;
  }
  const ghost = element.cloneNode(true);
  if (!(ghost instanceof HTMLElement)) {
    return null;
  }
  const { width } = element.getBoundingClientRect();
  ghost.style.width = `${width}px`;
  ghost.style.opacity = '';
  stripGhostAttributes(ghost);
  return { element: ghost, width };
};

/** Ancestors that clip their content, nearest first. */
export const getClippingAncestors = (element: Element): HTMLElement[] => {
  const ancestors: HTMLElement[] = [];
  for (
    let current: HTMLElement | null = element instanceof HTMLElement ? element : null;
    current && current !== document.body;
    current = current.parentElement
  ) {
    const { overflowX, overflowY } = window.getComputedStyle(current);
    if (overflowX !== 'visible' || overflowY !== 'visible') {
      ancestors.push(current);
    }
  }
  return ancestors;
};

/**
 * Moves a top-layer ghost to a viewport position and clips it to the visible
 * area of its surface, so it never floats over unrelated UI.
 */
export const placeLinkedDragGhost = (
  ghost: HTMLElement | null,
  position: ReorderPosition | null,
  clippingAncestors: readonly HTMLElement[],
) => {
  if (!ghost) {
    return;
  }
  if (!position) {
    ghost.style.visibility = 'hidden';
    return;
  }
  let clipLeft = 0;
  let clipTop = 0;
  let clipRight = window.innerWidth;
  let clipBottom = window.innerHeight;
  clippingAncestors.forEach((ancestor) => {
    const box = ancestor.getBoundingClientRect();
    clipLeft = Math.max(clipLeft, box.left);
    clipTop = Math.max(clipTop, box.top);
    clipRight = Math.min(clipRight, box.right);
    clipBottom = Math.min(clipBottom, box.bottom);
  });
  const { offsetWidth: width, offsetHeight: height } = ghost;
  // Negative insets leave room for the ghost's shadow when it is fully visible.
  ghost.style.clipPath = `inset(${clipTop - position.y}px ${position.x + width - clipRight}px ${
    position.y + height - clipBottom
  }px ${clipLeft - position.x}px)`;
  ghost.style.translate = `${position.x}px ${position.y}px`;
  ghost.style.visibility = 'visible';
};
