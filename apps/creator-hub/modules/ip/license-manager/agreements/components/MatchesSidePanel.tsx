import type { FunctionComponent, ReactNode, RefObject, TransitionEventHandler } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@rbx/ui';
import {
  shouldDismissFilterSidePanel,
  shouldDismissMatchSidePanel,
} from '../utils/matchesSidePanelDismiss';

const PANEL_SLIDE_DURATION_MS = 225;

export type MatchesSidePanelDismissMode = 'match' | 'filter';
export type MatchesSidePanelDismissReason = 'outsideClick' | 'escapeKey';

export interface MatchesSidePanelProps {
  open: boolean;
  onDismiss: (reason: MatchesSidePanelDismissReason) => void;
  testId: string;
  ariaLabel: string;
  dismissMode: MatchesSidePanelDismissMode;
  /** When `dismissMode` is `filter`, clicks on this button do not dismiss the panel. */
  dismissTriggerRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}

/**
 * Non-modal fixed side panel for IPH Matches. Replaces MUI `Drawer` on the Matches page.
 *
 * - Desktop-only for now; placement copied from the existing right-anchored drawer.
 * - Does not move focus on open (non-modal; table and filters remain tabbable).
 */
const MatchesSidePanel: FunctionComponent<MatchesSidePanelProps> = ({
  open,
  onDismiss,
  testId,
  ariaLabel,
  dismissMode,
  dismissTriggerRef,
  children,
}) => {
  const theme = useTheme();
  const panelRef = useRef<HTMLElement>(null);
  const openRef = useRef(open);
  const [isMounted, setIsMounted] = useState(open);
  const [slideIn, setSlideIn] = useState(false);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) {
      const slideOutFrameId = requestAnimationFrame(() => {
        setSlideIn(false);
      });

      return () => {
        cancelAnimationFrame(slideOutFrameId);
      };
    }

    let mountFrameId = 0;
    let slideInFrameId = 0;

    if (!isMounted) {
      mountFrameId = requestAnimationFrame(() => {
        setIsMounted(true);
        slideInFrameId = requestAnimationFrame(() => {
          setSlideIn(true);
        });
      });
    } else {
      slideInFrameId = requestAnimationFrame(() => {
        setSlideIn(true);
      });
    }

    return () => {
      cancelAnimationFrame(mountFrameId);
      cancelAnimationFrame(slideInFrameId);
    };
  }, [isMounted, open]);

  useEffect(() => {
    if (open || !isMounted || slideIn) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      if (!openRef.current) {
        setIsMounted(false);
      }
    }, PANEL_SLIDE_DURATION_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isMounted, open, slideIn]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const panel = panelRef.current;
      const shouldDismiss =
        dismissMode === 'match'
          ? shouldDismissMatchSidePanel(event, panel)
          : shouldDismissFilterSidePanel(event, panel, dismissTriggerRef?.current ?? null);

      if (shouldDismiss) {
        onDismiss('outsideClick');
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [dismissMode, dismissTriggerRef, onDismiss, open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss('escapeKey');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onDismiss, open]);

  const handleTransitionEnd: TransitionEventHandler<HTMLElement> = (event) => {
    if (event.target !== panelRef.current || event.propertyName !== 'transform') {
      return;
    }

    if (!openRef.current) {
      setIsMounted(false);
    }
  };

  if (!isMounted) {
    return null;
  }

  const panelClassName = [
    'fixed top-[var(--padding-medium)] right-[var(--padding-medium)] bottom-[var(--padding-medium)] [box-sizing:border-box] flex flex-col padding-large bg-surface-100 stroke-muted stroke-standard radius-large clip pointer-events-auto',
    '[width:440px] [min-width:min(320px,calc(100vw-var(--padding-medium)-var(--padding-medium)))] [max-width:calc(100vw-var(--padding-medium)-var(--padding-medium))]',
    'transition-transform duration-[225ms] ease-standard-out',
    slideIn
      ? '[transform:translateX(0)]'
      : '[transform:translateX(calc(100%_+_var(--padding-medium)))]',
  ].join(' ');

  return (
    <aside
      ref={panelRef}
      aria-label={ariaLabel}
      aria-hidden={!open}
      data-testid={testId}
      onTransitionEnd={handleTransitionEnd}
      className={panelClassName}
      style={{
        zIndex: theme.zIndex.drawer,
        boxShadow: theme.shadows[16],
      }}>
      {children}
    </aside>
  );
};

export default MatchesSidePanel;
