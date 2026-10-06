import type { FC } from 'react';
import { useCallback, useState } from 'react';
import InviteDialog from '@rbx/creator-publishing/Invite';
import { Button, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { PageLoading } from '@modules/miscellaneous/components';
import { useSnackbar } from '@modules/monetization-shared/snackbar/actions';
import { snackbarStore } from '@modules/monetization-shared/snackbar/store';
import EarlyTestersEmptyState from '../components/EarlyTestersEmptyState';
import EarlyTestersTable from '../components/EarlyTestersTable';
import { usePlaytesters, useRemovePlaytesters } from '../hooks/useEarlyTesters';
import useExperienceOwnerId from '../hooks/useExperienceOwnerId';

type CollaboratorPermissionsEarlyTestersContainerProps = {
  universeId: number;
};

const CollaboratorPermissionsEarlyTestersContainer: FC<
  CollaboratorPermissionsEarlyTestersContainerProps
> = ({ universeId }) => {
  const { translateWithNamespace } = useTranslation();
  const { enqueue } = useSnackbar();
  const { mutate: removePlaytesters, isPending: isSaving } = useRemovePlaytesters(universeId);
  const {
    playtesterIds,
    isLoading: isPlaytestersLoading,
    error: playtestersError,
    refetch,
  } = usePlaytesters(universeId);

  const ownerUserId = useExperienceOwnerId();
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [pendingRemovalIds, setPendingRemovalIds] = useState<ReadonlySet<number>>(new Set());
  const hasPendingRemovals = pendingRemovalIds.size > 0;

  const openInvite = useCallback(() => setIsInviteOpen(true), []);
  const closeInvite = useCallback(() => setIsInviteOpen(false), []);
  const handleShareComplete = useCallback(
    (status: string) => {
      void refetch();
      if (status === 'success') {
        setIsInviteOpen(false);
      }
    },
    [refetch],
  );

  const restoreEarlyTester = useCallback((userId: number) => {
    setPendingRemovalIds((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  }, []);

  const removeEarlyTester = useCallback(
    (userId: number, displayName: string) => {
      setPendingRemovalIds((prev) => new Set(prev).add(userId));
      enqueue({
        title: translateWithNamespace(
          'CreatorDashboard.Creations',
          'Message.RemovingFromEarlyTesters',
          {
            username: displayName,
          },
        ),
        actions: (
          <Link
            as='button'
            underline='always'
            size='Small'
            className='content-inverse-action-standard'
            onClick={() => {
              restoreEarlyTester(userId);
              snackbarStore.dismiss();
            }}>
            {translateWithNamespace('CreatorDashboard.Controls', 'Action.Undo')}
          </Link>
        ),
        shouldAutoDismiss: true,
        closeIconAriaLabel: translateWithNamespace('CreatorDashboard.Controls', 'Action.Close'),
      });
    },
    [enqueue, restoreEarlyTester, translateWithNamespace],
  );

  const handleSave = useCallback(() => {
    if (!hasPendingRemovals) {
      return;
    }
    removePlaytesters(Array.from(pendingRemovalIds), {
      onSuccess: () => {
        setPendingRemovalIds(new Set());
        enqueue({
          title: translateWithNamespace(
            'CreatorDashboard.Creations',
            'Message.SuccessfullyRemovedEarlyTesters',
          ),
          shouldAutoDismiss: true,
          closeIconAriaLabel: translateWithNamespace('CreatorDashboard.Controls', 'Action.Close'),
        });
      },
      onError: () => {
        enqueue({
          title: translateWithNamespace(
            'CreatorDashboard.Creations',
            'Message.FailedToRemoveEarlyTesters',
          ),
          shouldAutoDismiss: true,
          closeIconAriaLabel: translateWithNamespace('CreatorDashboard.Controls', 'Action.Close'),
        });
      },
    });
  }, [enqueue, hasPendingRemovals, pendingRemovalIds, removePlaytesters, translateWithNamespace]);

  const handleCancel = useCallback(() => {
    setPendingRemovalIds(new Set());
  }, []);

  const noop = useCallback(() => {}, []);

  if (isPlaytestersLoading) {
    return <PageLoading />;
  }

  return (
    <>
      {!playtestersError && playtesterIds.length === 0 ? (
        <EarlyTestersEmptyState onAdd={openInvite} />
      ) : (
        <>
          <EarlyTestersTable
            playtesterIds={playtesterIds}
            playtestersError={playtestersError}
            pendingRemovalIds={pendingRemovalIds}
            onRemoveEarlyTester={removeEarlyTester}
            onOpenInvite={openInvite}
            isSaving={isSaving}
          />
          <div className='flex gap-small'>
            <Button
              as='button'
              variant='Emphasis'
              size='Medium'
              isDisabled={!hasPendingRemovals || isSaving}
              isLoading={isSaving}
              onClick={handleSave}>
              {translateWithNamespace('CreatorDashboard.Controls', 'Action.Save')}
            </Button>
            <Button
              as='button'
              variant='Standard'
              size='Medium'
              isDisabled={!hasPendingRemovals || isSaving}
              onClick={handleCancel}>
              {translateWithNamespace('CreatorDashboard.Controls', 'Action.Cancel')}
            </Button>
          </div>
        </>
      )}
      {ownerUserId !== undefined && (
        <InviteDialog
          open={isInviteOpen}
          onOpenChange={setIsInviteOpen}
          hasCloseAffordance
          universeId={universeId}
          userId={ownerUserId}
          onCancel={closeInvite}
          onShareStart={noop}
          onShareComplete={handleShareComplete}
        />
      )}
    </>
  );
};

export default CollaboratorPermissionsEarlyTestersContainer;
