import type { FC } from 'react';
import React from 'react';
import type { TIconSize } from '@rbx/foundation-ui';
import { Icon, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';

type InfoTooltipIconProps = {
  tooltip: string;
  size: TIconSize;
};

/** An info icon that trails inline text and explains it on hover. */
const InfoTooltipIcon: FC<InfoTooltipIconProps> = ({ tooltip, size }) => (
  <Tooltip title={tooltip} position='bottom-center'>
    <TooltipTrigger asChild>
      <span className='inline-flex padding-left-xsmall [vertical-align:middle]'>
        <Icon name='icon-regular-circle-i' size={size} />
      </span>
    </TooltipTrigger>
  </Tooltip>
);

export default InfoTooltipIcon;
