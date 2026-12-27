import type { CSSProperties } from 'react';

// Geometry and states that Foundation utilities can't express, applied as inline styles. The
// package deliberately ships no CSS: it is self-contained internal tooling that hosts load on
// demand, so it needs nothing from them beyond the Foundation setup they already have (no
// stylesheet to import, no CSS Modules support) and adds nothing to their stylesheets.

/** The whole dock is the drag surface; unselectable text keeps a press from starting a native drag. */
export const toolbarStyle: CSSProperties = { cursor: 'grab', touchAction: 'none' };

// A square mark whose corners follow the dock's, inset by the dock's padding.
export const markStyle: CSSProperties = {
  width: 'var(--size-800)',
  paddingInline: 0,
  borderRadius: 'calc(var(--radius-large) - var(--padding-xsmall))',
};

// Collapses the dock's controls to nothing beside (or, vertically, below) the Roblox mark: a single
// grid track animates between 0fr and 1fr (an auto size can't transition), and the controls fade
// with it.
export const expandableStyle = (expanded: boolean, vertical: boolean): CSSProperties => ({
  [vertical ? 'gridTemplateRows' : 'gridTemplateColumns']: expanded ? '1fr' : '0fr',
  opacity: expanded ? 1 : 0,
});

/** Both panels share one width so switching between them does not move the popover. */
export const panelStyle: CSSProperties = {
  width: 'min(440px, calc(100vw - 32px))',
  // Radix reports the room left on whichever side the panel opens.
  maxHeight: 'min(720px, var(--radix-popover-content-available-height, calc(100dvh - 112px)))',
  overscrollBehavior: 'contain',
};

const POINTER_BORDER = '1px solid var(--color-stroke-default)';

/**
 * Pointer toward the dock, below the panel by default. `trackPointer` sets its offset along the
 * panel's edge and applies `pointerSideStyles` for whichever side of the dock Radix places it.
 */
export const pointerStyle: CSSProperties = {
  position: 'absolute',
  left: 'var(--dev-toolbar-pointer-offset, 50%)',
  bottom: -6,
  width: 12,
  height: 12,
  transform: 'translateX(-50%) rotate(45deg)',
  background: 'var(--color-surface-100)',
  borderRight: POINTER_BORDER,
  borderBottom: POINTER_BORDER,
};

const OFFSET = 'var(--dev-toolbar-pointer-offset, 50%)';
const NO_BORDERS = { borderTop: '0', borderRight: '0', borderBottom: '0', borderLeft: '0' };

// Applied to the element directly (see `trackPointer`), so these use DOM style names and strings.
// Keyed by the panel's side of the dock; the pointer sits on the panel's edge facing the dock.
export const pointerSideStyles: Record<
  'top' | 'bottom' | 'left' | 'right',
  Partial<CSSStyleDeclaration>
> = {
  top: {
    ...NO_BORDERS,
    left: OFFSET,
    top: 'auto',
    right: 'auto',
    bottom: '-6px',
    transform: 'translateX(-50%) rotate(45deg)',
    borderRight: POINTER_BORDER,
    borderBottom: POINTER_BORDER,
  },
  bottom: {
    ...NO_BORDERS,
    left: OFFSET,
    top: '-6px',
    right: 'auto',
    bottom: 'auto',
    transform: 'translateX(-50%) rotate(45deg)',
    borderLeft: POINTER_BORDER,
    borderTop: POINTER_BORDER,
  },
  left: {
    ...NO_BORDERS,
    left: 'auto',
    top: OFFSET,
    right: '-6px',
    bottom: 'auto',
    transform: 'translateY(-50%) rotate(45deg)',
    borderTop: POINTER_BORDER,
    borderRight: POINTER_BORDER,
  },
  right: {
    ...NO_BORDERS,
    left: '-6px',
    top: OFFSET,
    right: 'auto',
    bottom: 'auto',
    transform: 'translateY(-50%) rotate(45deg)',
    borderBottom: POINTER_BORDER,
    borderLeft: POINTER_BORDER,
  },
};

export const threeColumns: CSSProperties = { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' };

/** Inline, so it also wins over the `font` shorthand in `text-*` utilities. */
export const monoStyle: CSSProperties = {
  overflowWrap: 'anywhere',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};
