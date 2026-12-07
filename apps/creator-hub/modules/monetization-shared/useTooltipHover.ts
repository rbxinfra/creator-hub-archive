import { useCallback, useEffect, useRef, useState } from 'react';

export const DEFAULT_TOOLTIP_OPEN_DELAY_MS = 500;
export const DEFAULT_TOOLTIP_CLOSE_DELAY_MS = 100;

export type UseTooltipHoverOptions = {
  /** Hover time before opening. Defaults to `DEFAULT_TOOLTIP_OPEN_DELAY_MS`. */
  openDelayMs?: number;
  /** Grace period before closing, so the pointer can move from trigger to content. Defaults to `DEFAULT_TOOLTIP_CLOSE_DELAY_MS`. */
  closeDelayMs?: number;
};

export type UseTooltipHoverResult = {
  isOpen: boolean;
  /** Schedules opening; attach to the trigger's `onMouseEnter`. */
  handleOpen: () => void;
  /** Cancels a pending close; attach to the content's `onMouseEnter` and `onFocus`. */
  handleKeepOpen: () => void;
  /** Schedules closing; attach to `onMouseLeave` and `onBlur`. */
  handleClose: () => void;
  /** Applies an immediate change, e.g. Escape or outside click; pass to `onOpenChange`. */
  handleOpenChange: (nextOpen: boolean) => void;
};

/**
 * Opens a popover or tooltip after a short hover and keeps it open while the pointer or focus is
 * on its content, so interactive content (links, buttons) stays reachable. For plain,
 * non-interactive hover text, use Foundation's `Tooltip` instead.
 *
 * @example
 * ```tsx
 * import { useTooltipHover } from '@modules/monetization-shared/useTooltipHover';
 *
 * export function Example() {
 *   const { isOpen, handleOpen, handleKeepOpen, handleClose, handleOpenChange } =
 *     useTooltipHover({ openDelayMs: 300 });
 *
 *   return (
 *     <Popover open={isOpen} onOpenChange={handleOpenChange}>
 *       <PopoverTrigger asChild>
 *         <span onMouseEnter={handleOpen} onMouseLeave={handleClose}>Trigger</span>
 *       </PopoverTrigger>
 *       <PopoverContent ariaLabel='Details'>
 *         <div onMouseEnter={handleKeepOpen} onMouseLeave={handleClose}>Content</div>
 *       </PopoverContent>
 *     </Popover>
 *   );
 * }
 * ```
 */
export function useTooltipHover({
  openDelayMs = DEFAULT_TOOLTIP_OPEN_DELAY_MS,
  closeDelayMs = DEFAULT_TOOLTIP_CLOSE_DELAY_MS,
}: UseTooltipHoverOptions = {}): UseTooltipHoverResult {
  const [isOpen, setIsOpen] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const schedule = useCallback((nextOpen: boolean, delayMs: number) => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setIsOpen(nextOpen), delayMs);
  }, []);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const handleOpen = useCallback(() => schedule(true, openDelayMs), [schedule, openDelayMs]);
  const handleKeepOpen = useCallback(() => clearTimeout(timeoutRef.current), []);
  const handleClose = useCallback(() => schedule(false, closeDelayMs), [schedule, closeDelayMs]);
  const handleOpenChange = useCallback((nextOpen: boolean) => {
    clearTimeout(timeoutRef.current);
    setIsOpen(nextOpen);
  }, []);

  return { isOpen, handleOpen, handleKeepOpen, handleClose, handleOpenChange };
}
