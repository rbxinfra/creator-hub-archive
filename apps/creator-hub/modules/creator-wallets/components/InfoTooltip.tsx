import { type FC, useState } from 'react';
import { IconButton, Tooltip, TooltipTrigger, type TTooltipProps } from '@rbx/foundation-ui';

type InfoTooltipProps = Omit<TTooltipProps, 'children' | 'open' | 'onOpenChange'> & {
  iconAriaLabel: string;
  iconClassName?: string;
};

/** Info icon with a Tooltip that also opens on click, since Tooltip alone never opens on touch devices. */
const InfoTooltip: FC<InfoTooltipProps> = ({ iconAriaLabel, iconClassName, ...tooltipProps }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Tooltip {...tooltipProps} open={isOpen} onOpenChange={setIsOpen}>
      <TooltipTrigger asChild>
        <IconButton
          variant='Utility'
          size='XSmall'
          icon='icon-regular-circle-i'
          ariaLabel={iconAriaLabel}
          className={iconClassName}
          type='button'
          // Tooltip closes on trigger click unless the click is default-prevented.
          onClick={(e) => {
            e.preventDefault();
            setIsOpen(true);
          }}
        />
      </TooltipTrigger>
    </Tooltip>
  );
};

export default InfoTooltip;
