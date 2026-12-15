import React, { type ComponentProps, type FunctionComponent, useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, FormHelperText } from '@rbx/ui';
import DeactivateGroupDisclaimerContent from './DeactivateGroupDisclaimerContent';

type DialogCloseReason = Parameters<
  Exclude<ComponentProps<typeof Dialog>['onClose'], undefined>
>[1];

export type DeactivateGroupDialogCloseReason = DialogCloseReason | 'cancelButtonClick' | 'dismiss';

export type DeactivateGroupDialogProps = {
  isOpen: boolean;
  isAcknowledged: boolean;
  onClose: (reason: DeactivateGroupDialogCloseReason) => void;
  onAcknowledgedChange: (acknowledged: boolean) => void;
  onConfirm: () => void;
  isConfirming?: boolean;
  errorMessage?: string | null;
  usePendingFundsDisclosure?: boolean;
  onExited?: () => void;
};

const DeactivateGroupDialog: FunctionComponent<DeactivateGroupDialogProps> = ({
  isOpen,
  isAcknowledged,
  onClose,
  onAcknowledgedChange,
  onConfirm,
  isConfirming = false,
  errorMessage,
  usePendingFundsDisclosure = false,
  onExited,
}) => {
  const { translate } = useTranslation();

  const handleClose = useCallback(
    (reason: DeactivateGroupDialogCloseReason) => {
      if (isConfirming) {
        return;
      }
      onAcknowledgedChange(false);
      onClose(reason);
    },
    [isConfirming, onAcknowledgedChange, onClose],
  );

  const handleDialogClose = useCallback(
    (_event: unknown, reason: DialogCloseReason) => handleClose(reason),
    [handleClose],
  );

  const handleCancelClick = useCallback(() => handleClose('cancelButtonClick'), [handleClose]);
  const transitionProps = useMemo(() => (onExited ? { onExited } : undefined), [onExited]);

  return (
    <Dialog
      open={isOpen}
      onClose={handleDialogClose}
      TransitionProps={transitionProps}
      data-testid='deactivate-group-dialog'>
      <DialogTitle>{translate('Title.DeactivateGroupConfirmation')}</DialogTitle>
      <DialogContent dividers>
        <DeactivateGroupDisclaimerContent
          isAcknowledged={isAcknowledged}
          onAcknowledgedChange={onAcknowledgedChange}
          usePendingFundsDisclosure={usePendingFundsDisclosure}
        />
      </DialogContent>
      {errorMessage && <FormHelperText>{errorMessage}</FormHelperText>}
      <DialogActions>
        <Button
          variant='outlined'
          color='secondary'
          onClick={handleCancelClick}
          disabled={isConfirming}>
          {translate('Action.Cancel')}
        </Button>
        <Button
          data-testid='deactivate-group-confirm-button'
          variant='contained'
          color='destructive'
          disabled={!isAcknowledged || isConfirming}
          loading={isConfirming}
          onClick={onConfirm}>
          {translate('Action.DeactivateGroup')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DeactivateGroupDialog;
