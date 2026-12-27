import type { FunctionComponent } from 'react';
import React from 'react';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

interface EmbeddedGuidanceButtonProps {
  isOpen: boolean;
  panelId: string;
  onToggle: () => void;
}

/** The embedded layout's floating book button, which opens and closes the guidance panel. */
const EmbeddedGuidanceButton: FunctionComponent<EmbeddedGuidanceButtonProps> = ({
  isOpen,
  panelId,
  onToggle,
}) => {
  const { translate } = useTranslation();
  const label = translate('Label.ViewGuidance');

  return (
    <Tooltip position='left-center' title={label} delayDurationMs={200}>
      <TooltipTrigger asChild>
        <IconButton
          icon={isOpen ? 'icon-filled-book-open' : 'icon-regular-book-open'}
          ariaLabel={label}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          variant='Standard'
          size='Small'
          isCircular
          onClick={onToggle}
        />
      </TooltipTrigger>
    </Tooltip>
  );
};

export default EmbeddedGuidanceButton;
