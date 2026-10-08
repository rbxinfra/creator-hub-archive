import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import { Button } from '@rbx/ui';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { creatorHub } from '@modules/miscellaneous/urls';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import { DeactivateGroupError } from '@modules/react-query/groups/deactivateGroupErrors';
import { useDeactivateGroup } from '@modules/react-query/groups/groupQueries';
import useCurrentOrganization from '../../hooks/useCurrentOrganization';
import { OrganizationsEventName, logOrganizationsEvent } from '../../utils/eventUtils';
import DeactivateGroupDialog, {
  type DeactivateGroupDialogCloseReason,
} from './DeactivateGroupDialog';

type DeactivateGroupButtonProps = {
  groupId: number;
  disabled?: boolean;
};

const DeactivateGroupButton: FunctionComponent<DeactivateGroupButtonProps> = ({
  groupId,
  disabled = false,
}) => {
  const { translate } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { permissions } = useCurrentOrganization();
  const { setCurrentGroup } = useGroups();
  const router = useRouter();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const {
    mutateAsync: deactivateGroup,
    isPending: isDeactivating,
    error: deactivateError,
    reset: resetDeactivate,
  } = useDeactivateGroup();
  // Closing the 2SV prompt is the owner's choice, not a failure to report.
  const isChallengeClosed =
    deactivateError instanceof DeactivateGroupError &&
    deactivateError.reason === 'ChallengeAbandoned';
  let errorMessage: string | null = null;
  if (deactivateError instanceof Error && !isChallengeClosed) {
    errorMessage = translate(deactivateError.message);
  }

  const handleOpen = useCallback(() => {
    logOrganizationsEvent(
      unifiedLogger,
      OrganizationsEventName.ClickOrgsOpenDeactivateGroupDialog,
      {
        group_id: groupId.toString(),
      },
    );
    resetDeactivate();
    setIsDialogOpen(true);
    setIsAcknowledged(false);
  }, [groupId, resetDeactivate, unifiedLogger]);

  const handleCancel = useCallback(
    (reason: DeactivateGroupDialogCloseReason) => {
      logOrganizationsEvent(
        unifiedLogger,
        OrganizationsEventName.ClickOrgsCancelDeactivateGroupDialog,
        { group_id: groupId.toString(), reason },
      );
      setIsDialogOpen(false);
    },
    [groupId, unifiedLogger],
  );

  const handleConfirm = useCallback(async () => {
    const groupIdParam = groupId.toString();
    // Logged before the request: Set Up on the 2SV prompt unloads the tab, so no result event follows.
    logOrganizationsEvent(unifiedLogger, OrganizationsEventName.ClickOrgsConfirmDeactivateGroup, {
      group_id: groupIdParam,
    });
    try {
      await deactivateGroup(groupId);
      logOrganizationsEvent(unifiedLogger, OrganizationsEventName.ClickOrgsDeactivateGroupResult, {
        group_id: groupIdParam,
        outcome: 'success',
      });
      setIsAcknowledged(false);
      setIsDialogOpen(false);
      setCurrentGroup(null);
      void router.replace(creatorHub.dashboard.getUrl());
    } catch (error) {
      const failure = error instanceof DeactivateGroupError ? error : undefined;
      logOrganizationsEvent(unifiedLogger, OrganizationsEventName.ClickOrgsDeactivateGroupResult, {
        group_id: groupIdParam,
        outcome: 'error',
        reason: failure?.reason ?? 'Unknown',
        ...(failure?.errorCode !== undefined && { error_code: failure.errorCode.toString() }),
        ...(failure?.httpStatus !== undefined && { http_status: failure.httpStatus.toString() }),
      });
      // The mutation error is rendered inside the dialog.
    }
  }, [deactivateGroup, groupId, router, setCurrentGroup, unifiedLogger]);

  if (!permissions?.isOwner) {
    return null;
  }

  return (
    <>
      <Button
        data-testid='deactivate-group-button'
        color='destructive'
        variant='contained'
        size='small'
        disabled={isDeactivating || disabled}
        onClick={handleOpen}>
        {translate('Action.DeactivateGroup')}
      </Button>
      <DeactivateGroupDialog
        isOpen={isDialogOpen}
        isAcknowledged={isAcknowledged}
        onClose={handleCancel}
        onAcknowledgedChange={setIsAcknowledged}
        onConfirm={handleConfirm}
        isConfirming={isDeactivating}
        errorMessage={errorMessage}
      />
    </>
  );
};

export default DeactivateGroupButton;
