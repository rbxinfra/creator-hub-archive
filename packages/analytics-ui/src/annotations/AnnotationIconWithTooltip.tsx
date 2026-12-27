import type { FC } from 'react';
import React, { useCallback, useEffect, useId, useRef } from 'react';
import {
  clsx,
  Icon,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import type {
  AnnotationIconStatus,
  AnnotationTooltipClickHandler,
  AnnotationWithPosition,
} from '../types/Annotation';
import { AnnotationTooltipSurfaceClassName } from './annotationTooltipSurface';

export const iconSize = 28;

const IconClassName =
  'relative inline-flex padding-xsmall radius-small [box-shadow:0px_1px_4px_0px_rgba(0,0,0,0.12),0px_1px_1px_0px_rgba(0,0,0,0.12)]';
const InactiveIconClassName = 'bg-surface-300 content-emphasis';
const ActiveIconClassName = 'bg-[var(--color-content-emphasis)] content-inverse-emphasis';

const IconStatusClassName = 'absolute top-[70%] left-[70%] size-100 radius-circle';
const IconStatusColorClassName: Record<AnnotationIconStatus, string> = {
  Success: 'bg-system-success',
  Alert: 'bg-system-alert',
};

const TooltipSurfaceClassName = clsx(
  '[padding:0] clip max-width-[300px]',
  AnnotationTooltipSurfaceClassName,
);
const PopoverSurfaceClassName = clsx(TooltipSurfaceClassName, 'text-caption-medium radius-small');

const ClickableTooltipContentClassName = clsx(
  'block relative width-full [appearance:none] bg-none stroke-none padding-none cursor-pointer [border-radius:inherit] [color:inherit] [font:inherit] [text-align:inherit]',
  // An underline reads as a click target for text, but there is nothing to underline in a
  // thumbnail, and underlining every line of a card that mixes text with imagery is noise.
  // The tooltip clips to its rounded corners, so text needs room for the underline.
  // The variant matches content without imagery; Tailwind only sees complete class names.
  '[&:not(:has(img,svg,video,picture,canvas,[style*=background-image]))]:padding-bottom-[3px] [&:not(:has(img,svg,video,picture,canvas,[style*=background-image]))]:hover:underline [&:not(:has(img,svg,video,picture,canvas,[style*=background-image]))]:focus-visible:underline [text-underline-offset:2px]',
  // Tooltip content frequently covers the whole surface (a thumbnail, say), so the
  // hover state is an overlay on top of the content rather than a background behind it.
  "after:[content:''] after:absolute after:inset-[0] after:pointer-events-none after:transition-colors",
  'hover:after:bg-[color-mix(in_srgb,currentColor_18%,transparent)] focus-visible:after:bg-[color-mix(in_srgb,currentColor_18%,transparent)]',
);

// Tooltip content can hold its own links, so leaving the icon waits long enough for the pointer to
// cross the gap into the tooltip, which cancels the close.
export const TooltipCloseDelayMs = 150;

const preventAutoFocus = (event: Event) => {
  event.preventDefault();
};

type AnnotationIconWithTooltipProps = {
  annotation: AnnotationWithPosition;
  /**
   * Whether this annotation is the active one, which opens its tooltip. It comes from the parent
   * rather than the annotation context, so a hover only re-renders the icons whose state changes.
   */
  active: boolean;
  /** Called with the annotation's id when the pointer enters its icon. */
  onActivate?: (annotationId: string) => void;
  onTooltipClick?: AnnotationTooltipClickHandler;
  /**
   * Called when the pointer has left this icon and its tooltip. Deactivating is left to the caller:
   * a grouped icon is only one of several the pointer travels across, so the group keeps itself
   * active instead of clearing, while a standalone annotation clears.
   */
  onTooltipClose: () => void;
};

const AnnotationIconWithTooltip: FC<AnnotationIconWithTooltipProps> = ({
  annotation,
  active,
  onActivate,
  onTooltipClick,
  onTooltipClose,
}) => {
  const isInteractive = !!annotation.tooltip && !!onTooltipClick;
  const tooltipContentId = useId();
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const cancelScheduledClose = useCallback(() => {
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = undefined;
  }, []);
  useEffect(() => cancelScheduledClose, [cancelScheduledClose]);
  // Another annotation took over while this one was waiting to close, and closing now would
  // deactivate that one instead.
  useEffect(() => {
    if (!active) {
      cancelScheduledClose();
    }
  }, [active, cancelScheduledClose]);

  const handleTooltipOpen = useCallback(() => {
    cancelScheduledClose();
    onActivate?.(annotation.id);
  }, [annotation.id, cancelScheduledClose, onActivate]);
  const handlePointerLeave = useCallback(() => {
    cancelScheduledClose();
    if (annotation.tooltip) {
      closeTimerRef.current = setTimeout(onTooltipClose, TooltipCloseDelayMs);
    } else {
      onTooltipClose();
    }
  }, [annotation.tooltip, cancelScheduledClose, onTooltipClose]);
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        onTooltipClose();
      }
    },
    [onTooltipClose],
  );
  const handleTooltipClick = useCallback(() => {
    onTooltipClick?.(annotation);
  }, [annotation, onTooltipClick]);

  if (!annotation.icon) {
    return null;
  }

  const icon = (
    <span
      className={clsx(IconClassName, active ? ActiveIconClassName : InactiveIconClassName)}
      onMouseEnter={handleTooltipOpen}
      onMouseLeave={handlePointerLeave}>
      <Icon name={annotation.icon} size='Medium' />
      {annotation.iconStatus ? (
        <span
          aria-hidden='true'
          data-testid='annotation-icon-status'
          className={clsx(IconStatusClassName, IconStatusColorClassName[annotation.iconStatus])}
        />
      ) : null}
    </span>
  );

  if (!annotation.tooltip) {
    return icon;
  }

  if (isInteractive) {
    return (
      <Popover open={active} onOpenChange={handleOpenChange}>
        <PopoverAnchor asChild>{icon}</PopoverAnchor>
        <PopoverContent
          side='top'
          sideOffset={0}
          className={PopoverSurfaceClassName}
          aria-labelledby={tooltipContentId}
          onOpenAutoFocus={preventAutoFocus}>
          <div onMouseEnter={cancelScheduledClose} onMouseLeave={handlePointerLeave}>
            <button
              id={tooltipContentId}
              className={ClickableTooltipContentClassName}
              onClick={handleTooltipClick}
              type='button'>
              {annotation.tooltip}
            </button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  // Hovering the icon owns the open state, so Radix's closes are not forwarded: its hover-delay
  // timer can fire after the icon already opened the tooltip, and the "tooltip opened" event it
  // then dispatches closes this same tooltip.
  return (
    <Tooltip
      // Foundation colors the title's own wrapper, so the surface's text color is set again here.
      title={
        <div
          className='content-inverse-emphasis'
          onMouseEnter={cancelScheduledClose}
          onMouseLeave={handlePointerLeave}>
          {annotation.tooltip}
        </div>
      }
      position='top-center'
      hasBeak={false}
      open={active}
      contentClassName={TooltipSurfaceClassName}>
      <TooltipTrigger asChild>{icon}</TooltipTrigger>
    </Tooltip>
  );
};

export default React.memo(AnnotationIconWithTooltip);
