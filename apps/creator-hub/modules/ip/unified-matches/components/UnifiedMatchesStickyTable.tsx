import type { ReactNode } from 'react';
import { useCallback, useLayoutEffect, useRef } from 'react';
import { Table } from '@rbx/foundation-ui';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import styles from './UnifiedMatchesTable.module.css';

export type UnifiedMatchesTableHeaderKind = 'sticky' | 'semantic';

interface UnifiedMatchesStickyTableProps {
  children: ReactNode;
  className: string;
  renderHeader: (headerKind: UnifiedMatchesTableHeaderKind) => ReactNode;
}

const UnifiedMatchesStickyTable = ({
  children,
  className,
  renderHeader,
}: UnifiedMatchesStickyTableProps) => {
  const stickyTableRef = useRef<HTMLTableElement>(null);
  const bodyTableRef = useRef<HTMLTableElement>(null);

  const synchronizeTables = useCallback(() => {
    const stickyTable = stickyTableRef.current;
    const bodyTable = bodyTableRef.current;
    const stickyScroller = stickyTable?.parentElement;
    const bodyScroller = bodyTable?.parentElement;
    const measurementHeader = bodyTable?.querySelector<HTMLTableSectionElement>(
      '[data-unified-matches-measurement-header]',
    );
    const stickyCells = stickyTable?.querySelectorAll<HTMLElement>('thead th');
    const measurementCells = measurementHeader?.querySelectorAll<HTMLElement>('th');
    if (
      !stickyTable ||
      !bodyTable ||
      !stickyScroller ||
      !bodyScroller ||
      !measurementHeader ||
      !stickyCells ||
      !measurementCells ||
      stickyCells.length !== measurementCells.length
    ) {
      return;
    }

    const tableWidth = `${bodyTable.offsetWidth}px`;
    stickyTable.style.width = tableWidth;
    stickyTable.style.minWidth = tableWidth;
    stickyTable.style.tableLayout = 'fixed';
    stickyCells.forEach((stickyCell, index) => {
      const width = `${measurementCells[index].getBoundingClientRect().width}px`;
      stickyCell.style.width = width;
      stickyCell.style.minWidth = width;
      stickyCell.style.maxWidth = width;
    });
    bodyTable.style.marginTop = `-${measurementHeader.offsetHeight}px`;
    stickyScroller.scrollLeft = bodyScroller.scrollLeft;
  }, []);

  useLayoutEffect(() => {
    const stickyTable = stickyTableRef.current;
    const bodyTable = bodyTableRef.current;
    const stickyScroller = stickyTable?.parentElement;
    const bodyScroller = bodyTable?.parentElement;
    const measurementHeader = bodyTable?.querySelector<HTMLTableSectionElement>(
      '[data-unified-matches-measurement-header]',
    );
    if (!stickyTable || !bodyTable || !stickyScroller || !bodyScroller || !measurementHeader) {
      return undefined;
    }

    const synchronizeStickyScroll = () => {
      if (stickyScroller.scrollLeft !== bodyScroller.scrollLeft) {
        stickyScroller.scrollLeft = bodyScroller.scrollLeft;
      }
    };
    const synchronizeBodyScroll = () => {
      if (bodyScroller.scrollLeft !== stickyScroller.scrollLeft) {
        bodyScroller.scrollLeft = stickyScroller.scrollLeft;
      }
    };
    const revealFocusedControl = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        target.closest('[data-unified-matches-sticky-header-container]')
      ) {
        return;
      }

      const scrollContainer = document.getElementById(SCROLL_CONTAINER_ID);
      const tableRegion = stickyTable.closest('[data-unified-matches-table-region]');
      const stickyScope = tableRegion?.closest('[data-unified-matches-sticky-scope]');
      const selectionBar = stickyScope?.querySelector(
        '[data-unified-matches-selection-bar-sticky]',
      );
      if (!scrollContainer || !tableRegion) {
        return;
      }

      const scrollContainerRect = scrollContainer.getBoundingClientRect();
      const stickyBottom = Math.max(
        stickyTable
          .closest('[data-unified-matches-sticky-header-container]')
          ?.getBoundingClientRect().bottom ?? scrollContainerRect.top,
        selectionBar?.getBoundingClientRect().bottom ?? scrollContainerRect.top,
      );
      const targetRect = target.getBoundingClientRect();
      if (targetRect.top < stickyBottom && targetRect.bottom > scrollContainerRect.top) {
        scrollContainer.scrollBy({ top: targetRect.top - stickyBottom - 1 });
      }
    };

    synchronizeTables();
    bodyScroller.addEventListener('scroll', synchronizeStickyScroll, { passive: true });
    stickyScroller.addEventListener('scroll', synchronizeBodyScroll, { passive: true });
    bodyTable.addEventListener('focusin', revealFocusedControl);
    window.addEventListener('resize', synchronizeTables);

    const resizeObserver = new ResizeObserver(synchronizeTables);
    resizeObserver.observe(bodyScroller);
    resizeObserver.observe(bodyTable);
    resizeObserver.observe(measurementHeader);
    measurementHeader
      .querySelectorAll<HTMLElement>('th')
      .forEach((cell) => resizeObserver.observe(cell));

    return () => {
      bodyScroller.removeEventListener('scroll', synchronizeStickyScroll);
      stickyScroller.removeEventListener('scroll', synchronizeBodyScroll);
      bodyTable.removeEventListener('focusin', revealFocusedControl);
      window.removeEventListener('resize', synchronizeTables);
      resizeObserver.disconnect();
      stickyTable.removeAttribute('style');
      bodyTable.style.removeProperty('margin-top');
      if (!bodyTable.style.cssText) {
        bodyTable.removeAttribute('style');
      }
      stickyTable.querySelectorAll<HTMLElement>('thead th').forEach((cell) => {
        cell.removeAttribute('style');
      });
    };
  }, [synchronizeTables]);

  return (
    <div className={styles.tableRegion} data-unified-matches-table-region>
      <div className={styles.stickyHeaderContainer} data-unified-matches-sticky-header-container>
        <div className={styles.stickyHeaderScroller}>
          <Table
            ref={stickyTableRef}
            role='presentation'
            size='Medium'
            variant='Framed'
            className={className}>
            {renderHeader('sticky')}
          </Table>
        </div>
      </div>
      <div className={styles.bodyTableScroller}>
        <Table ref={bodyTableRef} size='Medium' variant='Framed' className={className}>
          {renderHeader('semantic')}
          {children}
        </Table>
      </div>
    </div>
  );
};

export default UnifiedMatchesStickyTable;
