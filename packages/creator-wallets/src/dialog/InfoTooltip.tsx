import { useCallback, useState, type FunctionComponent, type MouseEvent } from 'react';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';

interface InfoTooltipProps {
  ariaLabel: string;
  title: string;
}

/** Info icon whose tooltip also opens on click, since a hover tooltip never opens on touch devices. */
export const InfoTooltip: FunctionComponent<InfoTooltipProps> = ({ ariaLabel, title }) => {
  const [isOpen, setIsOpen] = useState(false);
  // Tooltip closes on trigger click unless the click is default-prevented.
  const openOnClick = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsOpen(true);
  }, []);
  return (
    <Tooltip
      title={title}
      ariaLabel={title}
      position='top-end'
      contentClassName='text-wrap text-truncate-none no-clip text-align-x-left'
      open={isOpen}
      onOpenChange={setIsOpen}>
      <TooltipTrigger asChild>
        <IconButton
          variant='Utility'
          size='XSmall'
          icon='icon-regular-circle-i'
          ariaLabel={ariaLabel}
          className='content-muted cursor-help'
          type='button'
          onClick={openOnClick}
        />
      </TooltipTrigger>
    </Tooltip>
  );
};
