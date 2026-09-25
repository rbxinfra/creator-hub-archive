import type { FunctionComponent } from 'react';
import React from 'react';
import { InfoOutlinedIcon, Tooltip } from '@rbx/ui';
import useExperienceGuidelinesStyles from '../containers/ExperienceGuidelines.styles';

export interface InfoTooltipProps {
  tooltipText: string;
}

const InfoTooltip: FunctionComponent<InfoTooltipProps> = ({ tooltipText }) => {
  const {
    classes: { tooltipIcon },
  } = useExperienceGuidelinesStyles();

  return (
    <Tooltip arrow title={tooltipText} placement='bottom'>
      <InfoOutlinedIcon fontSize='small' className={tooltipIcon} />
    </Tooltip>
  );
};

export default InfoTooltip;
