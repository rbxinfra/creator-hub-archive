import React, { useCallback, useMemo, useState } from 'react';
import type { TButtonVariant } from '@rbx/foundation-ui';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Tooltip } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ExperimentOperationStatus } from '../../api/universeExperimentationClientEnums';
import useCanConfigureOrPublish from '../../hooks/useCanConfigureOrPublish';
import useExperimentActionsWithOperationStatusObserver from '../hooks/useExperimentActionWithOperationStatusObserver';
import StopExperimentDialog from './StopExperimentDialog';

type StopExperimentButtonProps = {
  buttonLabel: FormattedText;
  /** `Alert` where stopping is the destructive action, such as the experiment header. */
  buttonVariant: TButtonVariant;
  experimentId: string;
};

const StopExperimentButton = ({
  buttonLabel,
  buttonVariant,
  experimentId,
}: StopExperimentButtonProps) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { canPublish, publishErrorMessage } = useCanConfigureOrPublish();
  const { getExperimentOperationStatus } = useExperimentActionsWithOperationStatusObserver();
  const isCompleting = useMemo(() => {
    const status = getExperimentOperationStatus(experimentId);
    return (
      status === ExperimentOperationStatus.Stopping ||
      status === ExperimentOperationStatus.RampingUp ||
      status === ExperimentOperationStatus.RollingOut
    );
  }, [experimentId, getExperimentOperationStatus]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const openDialog = useCallback(() => {
    setDialogOpen(true);
  }, []);
  const closeDialog = useCallback(() => {
    setDialogOpen(false);
  }, []);

  const label = useMemo(() => {
    if (isCompleting) {
      return translate(
        translationKey(
          'Label.StopExperimentButton.IsStopping',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      );
    }
    return buttonLabel;
  }, [buttonLabel, isCompleting, translate]);

  return (
    <>
      <Tooltip title={canPublish ? undefined : publishErrorMessage}>
        <span>
          <Button
            onClick={openDialog}
            variant={buttonVariant}
            size='Medium'
            isLoading={isCompleting}
            // Foundation's isLoading only shows a spinner, so a pending operation also disables it.
            isDisabled={!canPublish || isCompleting}>
            {label}
          </Button>
        </span>
      </Tooltip>
      <StopExperimentDialog
        experimentId={experimentId}
        open={dialogOpen}
        onClose={closeDialog}
        onCancel={closeDialog}
        onConfirmed={closeDialog}
      />
    </>
  );
};

export default StopExperimentButton;
