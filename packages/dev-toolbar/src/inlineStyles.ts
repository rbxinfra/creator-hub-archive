import type { CSSProperties } from 'react';

// Geometry and states that Foundation utilities can't express, applied as inline styles. The
// package deliberately ships no CSS: it is self-contained internal tooling that hosts load on
// demand, so it needs nothing from them beyond the Foundation setup they already have (no
// stylesheet to import, no CSS Modules support) and adds nothing to their stylesheets.

const DOCK_INSET = 'max(24px, env(safe-area-inset-bottom))';

/** Fixed at the bottom center until dragged; `dockPosition` overrides the placement. */
export const dockStyle: CSSProperties = {
  bottom: DOCK_INSET,
  left: '50%',
  transform: 'translateX(-50%)',
  zIndex: 9999,
  maxWidth: 'calc(100vw - 32px)',
};

export function dockPosition(position: { x: number; y: number }): CSSProperties {
  return { ...dockStyle, left: position.x, top: position.y, bottom: 'auto', transform: 'none' };
}

/** The whole dock is the drag surface; unselectable text keeps a press from starting a native drag. */
export const toolbarStyle: CSSProperties = { cursor: 'grab', touchAction: 'none' };

// A square mark whose corners follow the dock's, inset by the dock's padding.
export const markStyle: CSSProperties = {
  width: 'var(--size-800)',
  paddingInline: 0,
  borderRadius: 'calc(var(--radius-large) - var(--padding-xsmall))',
};

// Collapses the dock's controls to nothing beside the Roblox mark: a single grid track animates
// between 0fr and 1fr (an auto width can't transition), and the controls fade with it.
export const expandableStyle = (expanded: boolean): CSSProperties => ({
  gridTemplateColumns: expanded ? '1fr' : '0fr',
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
 * Pointer toward the dock, below the panel by default. `trackPointer` sets its offset and
 * applies `pointerSideStyles` when Radix flips the panel below the dock.
 */
export const pointerStyle: CSSProperties = {
  position: 'absolute',
  left: 'var(--dev-toolbar-pointer-x, 50%)',
  bottom: -6,
  width: 12,
  height: 12,
  transform: 'translateX(-50%) rotate(45deg)',
  background: 'var(--color-surface-100)',
  borderRight: POINTER_BORDER,
  borderBottom: POINTER_BORDER,
};

// Applied to the element directly (see `trackPointer`), so these use DOM style names and strings.
export const pointerSideStyles: Record<'top' | 'bottom', Partial<CSSStyleDeclaration>> = {
  top: {
    top: 'auto',
    bottom: '-6px',
    borderTop: '0',
    borderLeft: '0',
    borderRight: POINTER_BORDER,
    borderBottom: POINTER_BORDER,
  },
  bottom: {
    top: '-6px',
    bottom: 'auto',
    borderRight: '0',
    borderBottom: '0',
    borderLeft: POINTER_BORDER,
    borderTop: POINTER_BORDER,
  },
};

export const threeColumns: CSSProperties = { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' };

/** Separates consecutive flag rows. */
export const rowDividerStyle: CSSProperties = { borderTop: '1px solid var(--color-stroke-muted)' };

/** Inline, so it also wins over the `font` shorthand in `text-*` utilities. */
export const monoStyle: CSSProperties = {
  overflowWrap: 'anywhere',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};
