'use memo';

import type { FC } from 'react';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useManagePageTranslations } from '../useManagePageTranslations';

const PinToSidebarColumnHeader: FC = () => {
  const t = useManagePageTranslations();

  return (
    <span className='inline-flex items-center gap-xxsmall'>
      <span>{t.columnPinToSidebar}</span>
      <Tooltip title={t.columnPinToSidebarTooltip} position='top-center'>
        <TooltipTrigger asChild>
          <IconButton
            icon='icon-regular-circle-i'
            variant='Utility'
            size='XSmall'
            className='!cursor-help [&_.icon]:content-muted'
            ariaLabel={t.columnPinToSidebarTooltip}
          />
        </TooltipTrigger>
      </Tooltip>
    </span>
  );
};

export default PinToSidebarColumnHeader;
