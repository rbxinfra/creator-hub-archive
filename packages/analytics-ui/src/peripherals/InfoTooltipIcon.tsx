import type { FC, KeyboardEvent, MouseEvent } from 'react';
import React, { useCallback, useRef, useState } from 'react';
import type { TIconSize } from '@rbx/foundation-ui';
import { Icon, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';

type InfoTooltipIconProps = {
  tooltip: string;
  size: TIconSize;
};

/** Inline help that opens on hover, focus, or tap (including inside summary tabs). */
const InfoTooltipIcon: FC<InfoTooltipIconProps> = ({ tooltip, size }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wasOpenOnPointerDown = useRef<boolean | null>(null);
  const handlePointerDown = useCallback(() => {
    wasOpenOnPointerDown.current = isOpen;
  }, [isOpen]);
  const toggleTooltip = useCallback((event: MouseEvent<HTMLSpanElement>) => {
    // Radix normally closes tooltips on click. This trigger explicitly supports tap-to-toggle.
    event.preventDefault();
    event.stopPropagation();
    const pointerDownOpen = wasOpenOnPointerDown.current;
    wasOpenOnPointerDown.current = null;
    setIsOpen((open) => !(pointerDownOpen ?? open));
  }, []);
  const handleKeyDown = useCallback((event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      wasOpenOnPointerDown.current = null;
      setIsOpen((open) => !open);
    }
  }, []);

  return (
    <Tooltip
      title={tooltip}
      position='bottom-center'
      open={isOpen}
      onOpenChange={setIsOpen}
      contentClassName='[box-sizing:border-box] max-width-[min(300px,calc(100vw-32px),var(--radix-tooltip-content-available-width))] [&>div]:text-wrap [&>div]:[overflow-wrap:anywhere]'>
      <TooltipTrigger asChild>
        {/* Summaries can live inside tab buttons, so avoid nesting a native button. */}
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This control also renders inside native tab buttons.
          role='button'
          tabIndex={0}
          aria-label={tooltip}
          aria-expanded={isOpen}
          onPointerDown={handlePointerDown}
          onClick={toggleTooltip}
          onKeyDown={handleKeyDown}
          className='inline-flex shrink-0 items-center justify-center min-width-500 min-height-500 cursor-pointer focus-visible:outline-focus [vertical-align:middle] [@media(pointer:coarse)]:min-width-1100 [@media(pointer:coarse)]:min-height-1100'>
          <Icon name='icon-regular-circle-i' size={size} />
        </span>
      </TooltipTrigger>
    </Tooltip>
  );
};

export default InfoTooltipIcon;
