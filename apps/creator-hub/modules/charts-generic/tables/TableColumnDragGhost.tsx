import type { ReactNode, Ref, RefObject } from 'react';
import { useLayoutEffect, useRef } from 'react';
import { DragOverlay } from '@dnd-kit/react';
import { IconButton } from '@rbx/foundation-ui';
import { DragHandleIcon } from '@rbx/ui';
import type { ColumnDragGhost } from './tableColumnDragDom';
import {
  TABLE_COLUMN_DRAG_DURATION_MS,
  TABLE_COLUMN_DRAG_EASING,
} from './tableColumnReorderAnimation';
import styles from './TableColumnDragGhost.module.css';

const DROP_ANIMATION = {
  duration: TABLE_COLUMN_DRAG_DURATION_MS,
  easing: TABLE_COLUMN_DRAG_EASING,
};

export type TableColumnDragGhostVariant = 'card' | 'column';

type TableColumnDragGhostFrameProps = {
  readonly ghost: ColumnDragGhost;
  readonly variant: TableColumnDragGhostVariant;
  /** Extra chrome drawn over the clone, such as the table's drag handle. */
  readonly decoration?: ReactNode;
  readonly ref?: Ref<HTMLDivElement>;
};

function ClonedGhostContent({ ghost }: { readonly ghost: ColumnDragGhost }) {
  const hostRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return undefined;
    }
    host.replaceChildren(ghost.element);
    return () => host.replaceChildren();
  }, [ghost]);
  return <div ref={hostRef} className={styles.content} />;
}

function TableColumnDragGhostFrame({
  ghost,
  variant,
  decoration,
  ref,
}: TableColumnDragGhostFrameProps) {
  return (
    <div
      ref={ref}
      className={`${styles.frame} ${variant === 'column' ? styles.columnFrame : styles.cardFrame}`}
      style={{ width: ghost.width }}
      aria-hidden='true'>
      <ClonedGhostContent ghost={ghost} />
      <span className='[display:contents]'>{decoration}</span>
    </div>
  );
}

type TableColumnDragOverlayProps = Omit<TableColumnDragGhostFrameProps, 'ghost'> & {
  readonly ghost: ColumnDragGhost | null;
};

/**
 * Must stay mounted inside the `DragDropProvider`: dnd-kit drags the source
 * element itself when no overlay is registered at drag start.
 */
export function TableColumnDragOverlay({ ghost, ...frameProps }: TableColumnDragOverlayProps) {
  return (
    <DragOverlay className={styles.overlayHost} dropAnimation={DROP_ANIMATION}>
      {ghost ? <TableColumnDragGhostFrame ghost={ghost} {...frameProps} /> : null}
    </DragOverlay>
  );
}

/** The header drag handle, drawn centered on the ghost's top border. */
export function TableColumnDragHandleDecoration({ label }: { readonly label: string }) {
  return (
    <span className={styles.columnHandle}>
      <IconButton
        aria-hidden='true'
        ariaLabel={label}
        tabIndex={-1}
        size='XSmall'
        variant='OverMedia'
        icon='icon-filled-minus'
        className='[&>span.icon]:invisible'
      />
      <DragHandleIcon
        fontSize='small'
        className='absolute top-[50%] left-[50%] [transform:translate(-50%,-50%)] pointer-events-none content-[var(--color-extended-white-100)]'
      />
    </span>
  );
}

type LinkedTableColumnDragGhostProps = Omit<TableColumnDragGhostFrameProps, 'ref'> & {
  /** Positioned every frame by the drag link. */
  readonly popoverRef: RefObject<HTMLDivElement | null>;
};

/**
 * Mirrors a drag happening on another surface. Rendered in the top layer so
 * transformed or clipped ancestors (sheets, scroll containers) cannot offset it.
 */
export function LinkedTableColumnDragGhost({
  popoverRef,
  ...frameProps
}: LinkedTableColumnDragGhostProps) {
  useLayoutEffect(() => {
    const popover = popoverRef.current;
    if (!popover) {
      return undefined;
    }
    // Stay hidden until the drag link places the ghost for the first time.
    popover.style.visibility = 'hidden';
    if (typeof popover.showPopover !== 'function') {
      return undefined;
    }
    popover.showPopover();
    return () => {
      if (popover.matches(':popover-open')) {
        popover.hidePopover();
      }
    };
  }, [popoverRef]);
  return (
    <div ref={popoverRef} popover='manual' className={styles.linkedGhost} aria-hidden='true'>
      <TableColumnDragGhostFrame {...frameProps} />
    </div>
  );
}
