import type {
  ComponentProps,
  FunctionComponent,
  KeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  EducationalTooltip,
  EducationalTooltipBody,
  EducationalTooltipContent,
  EducationalTooltipCustomFooter,
  EducationalTooltipDescription,
  EducationalTooltipTrigger,
  Link,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
} from '@rbx/foundation-ui';

// oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Disabled buttons cannot receive focus, so their wrappers provide keyboard access to linked guidance.

export interface DisabledActionTooltipLink {
  href: string;
  label: string;
  onClick?: () => void;
}

interface DisabledActionTooltipProps {
  reason: string;
  link?: DisabledActionTooltipLink;
  position?: ComponentProps<typeof EducationalTooltipContent>['position'];
  wrapperClassName?: string;
  children: (props: { 'aria-describedby': string }) => ReactNode;
}

const CLOSE_DELAY_MS = 150;
const DISMISS_EVENT = 'disabled-action-tooltip-dismiss';

export const dismissDisabledActionTooltips = () => {
  document.dispatchEvent(new Event(DISMISS_EVENT));
};

const isPointerMovingTowardTooltip = (
  event: ReactPointerEvent<HTMLSpanElement>,
  position: NonNullable<DisabledActionTooltipProps['position']>,
) => {
  const rect = event.currentTarget.getBoundingClientRect();
  const [side] = position.split('-');
  switch (side) {
    case 'top':
      return event.clientY <= rect.top;
    case 'bottom':
      return event.clientY >= rect.bottom;
    case 'left':
      return event.clientX <= rect.left;
    case 'right':
      return event.clientX >= rect.right;
    default:
      return false;
  }
};

const DisabledActionTooltip: FunctionComponent<DisabledActionTooltipProps> = ({
  reason,
  link,
  position = 'top-center',
  wrapperClassName,
  children,
}) => {
  const reasonId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const suppressNextFocusOpenRef = useRef(false);

  const cancelClose = useCallback(() => {
    if (closeTimeoutRef.current !== undefined) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = undefined;
    }
  }, []);
  const openTooltip = useCallback(() => {
    dismissDisabledActionTooltips();
    cancelClose();
    setIsOpen(true);
  }, [cancelClose]);
  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
      closeTimeoutRef.current = undefined;
    }, CLOSE_DELAY_MS);
  }, [cancelClose]);
  const closeTooltip = useCallback(() => {
    cancelClose();
    setIsOpen(false);
  }, [cancelClose]);
  const handleTriggerClick = useCallback(
    (event: MouseEvent<HTMLSpanElement>) => {
      event.preventDefault();
      openTooltip();
    },
    [openTooltip],
  );
  const handleTriggerFocus = useCallback(() => {
    if (suppressNextFocusOpenRef.current) {
      suppressNextFocusOpenRef.current = false;
      return;
    }
    openTooltip();
  }, [openTooltip]);
  const handleLinkClick = useCallback(() => {
    suppressNextFocusOpenRef.current = true;
    link?.onClick?.();
    closeTooltip();
  }, [closeTooltip, link]);
  const handleLinkKeyDown = useCallback(
    (event: KeyboardEvent<HTMLAnchorElement>) => {
      if (event.key === 'Tab') {
        event.preventDefault();
        suppressNextFocusOpenRef.current = true;
        closeTooltip();
        triggerRef.current?.focus();
        return;
      }
      if (event.key === 'Escape') {
        suppressNextFocusOpenRef.current = true;
      }
    },
    [closeTooltip],
  );
  const handleTriggerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLSpanElement>) => {
      if (event.key === 'Tab' && !event.shiftKey && isOpen) {
        event.preventDefault();
        linkRef.current?.focus();
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setIsOpen((current) => !current);
      }
    },
    [isOpen],
  );
  const handleTriggerPointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLSpanElement>) => {
      if (isPointerMovingTowardTooltip(event, position)) {
        scheduleClose();
      } else {
        closeTooltip();
      }
    },
    [closeTooltip, position, scheduleClose],
  );

  useEffect(() => cancelClose, [cancelClose]);
  useEffect(() => {
    document.addEventListener(DISMISS_EVENT, closeTooltip);
    return () => document.removeEventListener(DISMISS_EVENT, closeTooltip);
  }, [closeTooltip]);

  const button = children({ 'aria-describedby': reasonId });

  if (!link) {
    return (
      <>
        <Tooltip title={reason} position={position}>
          <TooltipTrigger asChild>
            <span className={wrapperClassName}>{button}</span>
          </TooltipTrigger>
        </Tooltip>
        <VisuallyHidden id={reasonId}>{reason}</VisuallyHidden>
      </>
    );
  }

  return (
    <>
      <EducationalTooltip open={isOpen} onOpenChange={setIsOpen}>
        <EducationalTooltipTrigger asChild>
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- The focusable wrapper opens guidance for a disabled button. */}
          <span
            ref={triggerRef}
            tabIndex={0}
            aria-describedby={reasonId}
            className={wrapperClassName}
            onFocus={handleTriggerFocus}
            onPointerEnter={openTooltip}
            onPointerLeave={handleTriggerPointerLeave}
            onPointerDown={openTooltip}
            onClick={handleTriggerClick}
            onKeyDown={handleTriggerKeyDown}>
            {button}
          </span>
        </EducationalTooltipTrigger>
        <EducationalTooltipContent
          position={position}
          hasBeak
          className='[z-index:1300!important]'
          onOpenAutoFocus={(event) => event.preventDefault()}>
          <div
            data-disabled-action-tooltip-content
            onFocusCapture={cancelClose}
            onPointerEnter={cancelClose}
            onPointerLeave={scheduleClose}>
            <EducationalTooltipBody>
              <EducationalTooltipDescription>{reason}</EducationalTooltipDescription>
            </EducationalTooltipBody>
            <EducationalTooltipCustomFooter className='padding-top-none'>
              <Link
                ref={linkRef}
                href={link.href}
                target='_blank'
                rel='noopener noreferrer'
                onClick={handleLinkClick}
                onKeyDown={handleLinkKeyDown}>
                {link.label}
              </Link>
            </EducationalTooltipCustomFooter>
          </div>
        </EducationalTooltipContent>
      </EducationalTooltip>
      <VisuallyHidden id={reasonId}>{reason}</VisuallyHidden>
    </>
  );
};

export default DisabledActionTooltip;

// oxlint-enable jsx-a11y/no-noninteractive-tabindex
