import type { FunctionComponent, KeyboardEvent, MouseEvent } from 'react';
import { useCallback, useState } from 'react';
import {
  Button,
  EducationalTooltip,
  EducationalTooltipBody,
  EducationalTooltipContent,
  EducationalTooltipCustomFooter,
  EducationalTooltipDescription,
  EducationalTooltipTitle,
  EducationalTooltipTrigger,
  Icon,
  Link,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';

const APPEAL_HELP_URL = 'https://en.help.roblox.com/hc/articles/360000245263';

export type DevelopmentItemRejectedWarningLabels = {
  learnMore: string;
  restrictedContent: string;
  restrictedContentDescription: string;
  violation: string;
};

type DevelopmentItemRejectedWarningProps = {
  canAppeal: boolean;
  labels: DevelopmentItemRejectedWarningLabels;
};

const stopPropagation = (event: KeyboardEvent<HTMLElement> | MouseEvent<HTMLElement>) => {
  event.stopPropagation();
};

/** A moderation warning that explains the rejection when clicked, like Asset Manager in Studio. */
const DevelopmentItemRejectedWarning: FunctionComponent<DevelopmentItemRejectedWarningProps> = ({
  canAppeal,
  labels,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const handleTriggerClick = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    // Grid tiles wrap the warning in their link, so the click must not follow it. Cancelling the
    // click also skips the trigger's own toggle, so this toggles the details instead.
    event.preventDefault();
    setIsOpen((wasOpen) => !wasOpen);
  }, []);

  return (
    // Sits above the list cell's overlay link. React bubbles events from the portaled details
    // through here too, so neither selects the list row nor opens the grid tile.
    <span
      className='relative [z-index:2] inline-flex shrink-0'
      onClick={stopPropagation}
      onKeyDown={stopPropagation}
      role='presentation'>
      <EducationalTooltip onOpenChange={setIsOpen} open={isOpen}>
        {/* The triggers don't forward props, so the hover tooltip wraps the click trigger. */}
        <Tooltip position='top-center' title={labels.violation}>
          <TooltipTrigger asChild>
            <span className='inline-flex'>
              <EducationalTooltipTrigger asChild>
                <Link
                  aria-label={labels.violation}
                  as='button'
                  className='inline-flex radius-small'
                  onClick={handleTriggerClick}
                  underline='none'
                  variant='Inline'>
                  <Icon
                    aria-hidden
                    className='content-system-warning'
                    name='icon-filled-triangle-exclamation'
                    size='Small'
                  />
                </Link>
              </EducationalTooltipTrigger>
            </span>
          </TooltipTrigger>
        </Tooltip>
        <EducationalTooltipContent position='right-center'>
          <EducationalTooltipBody>
            <EducationalTooltipTitle>{labels.restrictedContent}</EducationalTooltipTitle>
            <EducationalTooltipDescription>
              {labels.restrictedContentDescription}
            </EducationalTooltipDescription>
          </EducationalTooltipBody>
          {canAppeal && (
            <EducationalTooltipCustomFooter className='padding-top-none'>
              <Button
                as='a'
                href={APPEAL_HELP_URL}
                rel='noopener noreferrer'
                size='Small'
                target='_blank'
                variant='Standard'>
                {labels.learnMore}
              </Button>
            </EducationalTooltipCustomFooter>
          )}
        </EducationalTooltipContent>
      </EducationalTooltip>
    </span>
  );
};

export default DevelopmentItemRejectedWarning;
