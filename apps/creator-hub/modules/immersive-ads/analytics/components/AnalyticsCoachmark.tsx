import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import {
  Button,
  EducationalTooltip,
  EducationalTooltipBody,
  EducationalTooltipContent,
  EducationalTooltipCustomFooter,
  EducationalTooltipDescription,
  EducationalTooltipTitle,
  EducationalTooltipTrigger,
} from '@rbx/foundation-ui';
import type { TEducationalTooltipContentProps } from '@rbx/foundation-ui';

export type AnalyticsCoachmarkText = {
  title: string;
  description: string;
  okLabel: string;
  closeLabel: string;
};

type AnalyticsCoachmarkProps = AnalyticsCoachmarkText & {
  open: boolean;
  /** Called when the coachmark is closed by OK, the close button, or a click outside. */
  onDismiss: () => void;
  position: TEducationalTooltipContentProps['position'];
  /** Class for the element that wraps `children` and anchors the coachmark. */
  anchorClassName?: string;
  children: ReactNode;
};

// The coachmark can open on page load, so it must not pull focus from the page.
const preventAutoFocus = (event: Event) => event.preventDefault();

/**
 * Becomes true once the anchor has been on screen, so a coachmark below the
 * fold waits until it can be seen instead of being dismissed by an unrelated
 * click elsewhere on the page.
 */
const useHasBeenVisible = (anchorRef: RefObject<HTMLDivElement | null>, enabled: boolean) => {
  const [hasBeenVisible, setHasBeenVisible] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!enabled || hasBeenVisible || anchor === null) {
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setHasBeenVisible(true);
      }
    });
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [anchorRef, enabled, hasBeenVisible]);

  return hasBeenVisible;
};

const AnalyticsCoachmark = ({
  open,
  onDismiss,
  position,
  title,
  description,
  okLabel,
  closeLabel,
  anchorClassName,
  children,
}: AnalyticsCoachmarkProps) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const hasBeenVisible = useHasBeenVisible(anchorRef, open);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        onDismiss();
      }
    },
    [onDismiss],
  );

  return (
    <EducationalTooltip open={open && hasBeenVisible} onOpenChange={handleOpenChange}>
      <EducationalTooltipTrigger asChild>
        <div ref={anchorRef} className={anchorClassName}>
          {children}
        </div>
      </EducationalTooltipTrigger>
      <EducationalTooltipContent
        position={position}
        hasCloseAffordance
        closeLabel={closeLabel}
        hasBeak
        onOpenAutoFocus={preventAutoFocus}>
        <EducationalTooltipBody>
          <EducationalTooltipTitle>{title}</EducationalTooltipTitle>
          <EducationalTooltipDescription>{description}</EducationalTooltipDescription>
        </EducationalTooltipBody>
        <EducationalTooltipCustomFooter className='flex justify-end padding-top-none'>
          <Button variant='Emphasis' size='Small' onClick={onDismiss}>
            {okLabel}
          </Button>
        </EducationalTooltipCustomFooter>
      </EducationalTooltipContent>
    </EducationalTooltip>
  );
};

export default AnalyticsCoachmark;
