import type { FunctionComponent } from 'react';
import React, { useCallback, useState, useMemo, useEffect } from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { DialogTemplate, Typography, useDialog, useSnackbar } from '@rbx/ui';
import { enableReachStatusBadge } from '@generated/flags/creatorGameops';
import coreContentClient from '@modules/clients/coreContent';
import developClient from '@modules/clients/develop';
import { toastDurationTime } from '@modules/miscellaneous/common';
import type CreationData from '../interfaces/CreationData';
import { isReachStatusReady, type ReachStatus } from './ReachStatusBadge';
import TrackedMenuItem from './TrackedMenuItem';

export interface ItemCardPrivacyButtonProps {
  creation: CreationData;
  updateItemPrivacy: (isActive: boolean, reachStatus?: ReachStatus) => void;
  handleClose: () => void;
  isDisabled?: boolean;
}

const ItemCardPrivacyButton: FunctionComponent<
  React.PropsWithChildren<ItemCardPrivacyButtonProps>
> = ({ creation, updateItemPrivacy, handleClose, isDisabled }) => {
  const [isPrivacyUpdating, setIsPrivacyUpdating] = useState<boolean>(false);
  const { open, close: closeDialog, configure } = useDialog();
  const { translate } = useTranslation();
  const { enqueue, close: closeSnackbar } = useSnackbar();
  const { ready: isReachStatusBadgeFlagReady, value: isReachStatusBadgeEnabled } =
    useFlag(enableReachStatusBadge);
  const showReachStatusBadge = isReachStatusBadgeFlagReady && isReachStatusBadgeEnabled;

  const showBottomMsg = useCallback(
    (msg: string) => {
      enqueue({
        message: msg,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        autoHideDuration: toastDurationTime,
        autoHide: true,
        onClose: closeSnackbar,
      });
    },
    [enqueue, closeSnackbar],
  );

  const handleDialogClose = useCallback(() => {
    closeDialog();
  }, [closeDialog]);

  const handleTogglePrivacy = useCallback(async () => {
    setIsPrivacyUpdating(true);
    const privacyPromise = creation.isActive
      ? developClient.deactivateGame(creation.universeId ?? 0)
      : developClient.activateGame(creation.universeId ?? 0);
    try {
      await privacyPromise;
      const universeId = creation.universeId;
      let reachStatus: ReachStatus | undefined;
      if (showReachStatusBadge && universeId) {
        try {
          const chipStatus = await coreContentClient.coreContentGetUniverseChipStatus({
            universeId,
          });
          if (isReachStatusReady(chipStatus)) {
            reachStatus = chipStatus;
          }
        } catch {
          reachStatus = undefined;
        }
      }
      updateItemPrivacy(!creation.isActive, reachStatus);
      showBottomMsg(translate('Message.PrivacyUpdateSuccess'));
    } catch {
      showBottomMsg(translate('Response.UnknownError'));
    } finally {
      setIsPrivacyUpdating(false);
      handleDialogClose();
      handleClose();
    }
  }, [
    creation,
    handleDialogClose,
    showBottomMsg,
    translate,
    handleClose,
    updateItemPrivacy,
    showReachStatusBadge,
  ]);

  const confirmMakePrivateDialog = useMemo(() => {
    return (
      <DialogTemplate
        onConfirm={handleTogglePrivacy}
        onCancel={closeDialog}
        title={translate('Action.Confirm')}
        content={translate('Description.MakePrivate')}
        confirmText={translate('Action.OK')}
        cancelText={translate('Action.Cancel')}
        loading={isPrivacyUpdating}
      />
    );
  }, [isPrivacyUpdating, handleTogglePrivacy, translate, closeDialog]);

  const handleDialogOpen = useCallback(() => {
    configure(confirmMakePrivateDialog);
    open();
  }, [confirmMakePrivateDialog, open, configure]);

  useEffect(() => {
    if (isPrivacyUpdating) {
      configure(confirmMakePrivateDialog);
    }
  }, [isPrivacyUpdating, confirmMakePrivateDialog, configure]);
  const actionKey = creation.isActive ? 'Action.MakePrivate' : 'Action.MakePublic';

  return (
    <TrackedMenuItem
      onClick={creation.isActive ? handleDialogOpen : handleTogglePrivacy}
      itemKey={actionKey}
      disabled={isPrivacyUpdating || isDisabled}>
      <Typography>{translate(actionKey)}</Typography>
    </TrackedMenuItem>
  );
};

export default ItemCardPrivacyButton;
