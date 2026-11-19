'use memo';

import type { FC } from 'react';
import type { TButtonProps } from '@rbx/ui';
import { Button, FiberManualRecordIcon } from '@rbx/ui';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useLiveEventsButtonStyles from './LiveEventsButton.styles';

const LiveEventsButton: FC<TButtonProps & { showRecordIcon?: boolean }> = ({
  showRecordIcon = true,
  ...props
}) => {
  const { tPendingTranslation } = useRAQIV2TranslationDependencies();
  const {
    classes: { button },
  } = useLiveEventsButtonStyles();
  return (
    <Button
      variant='outlined'
      className={button}
      endIcon={showRecordIcon ? <FiberManualRecordIcon /> : undefined}
      {...props}
      data-testid='live-events-button'>
      {tPendingTranslation(
        'View events',
        'Button on recommended events pages that opens a dialog listing live events.',
        translationKey('Action.ViewLiveEvents', TranslationNamespace.Analytics),
      )}
    </Button>
  );
};

export default LiveEventsButton;
