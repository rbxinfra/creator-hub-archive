import type { FunctionComponent } from 'react';
import React from 'react';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import useTooltipInteractions from '../hooks/useTooltipInteractions';

export interface InfoTooltipProps {
  tooltipText: string;
}

/**
 * An info icon that explains a table heading. It opens on hover and keyboard focus, and a tap
 * toggles it, since Foundation's tooltip doesn't open on touch by itself.
 */
const InfoTooltip: FunctionComponent<InfoTooltipProps> = ({ tooltipText }) => {
  const { tooltipProps, triggerProps } = useTooltipInteractions();

  return (
    <span className='inline-flex shrink-0 [margin-left:var(--gap-small)]'>
      <Tooltip
        position='bottom-center'
        title={tooltipText}
        {...tooltipProps}
        contentClassName='text-wrap text-truncate-none no-clip text-align-x-left max-width-[min(320px,90vw)]'>
        <TooltipTrigger asChild>
          <IconButton
            type='button'
            icon='icon-regular-circle-i'
            variant='Utility'
            size='XSmall'
            ariaLabel={tooltipText}
            {...triggerProps}
          />
        </TooltipTrigger>
      </Tooltip>
    </span>
  );
};

export default InfoTooltip;
