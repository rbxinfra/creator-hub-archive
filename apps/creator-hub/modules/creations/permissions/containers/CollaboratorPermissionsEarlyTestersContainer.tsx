import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSnackbar } from '@modules/monetization-shared/snackbar/actions';
import { snackbarStore } from '@modules/monetization-shared/snackbar/store';
import EarlyTestersTable from '../components/EarlyTestersTable';
import { useRemovePlaytesters } from '../hooks/useEarlyTesters';

type CollaboratorPermissionsEarlyTestersContainerProps = {
  universeId: number;
};

const CollaboratorPermissionsEarlyTestersContainer: FC<
  CollaboratorPermissionsEarlyTestersContainerProps
> = ({ universeId }) => {
  const { translateWithNamespace } = useTranslation();
  const { enqueue } = useSnackbar();
  const { mutate: removePlaytesters, isPending: isSaving } = useRemovePlaytesters(universeId);

  const [pendingRemovalIds, setPendingRemovalIds] = useState<ReadonlySet<number>>(new Set());
  const hasPendingRemovals = pendingRemovalIds.size > 0;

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
        actionLabel: translateWithNamespace('CreatorDashboard.Controls', 'Action.Undo'),
        onAction: () => {
          restoreEarlyTester(userId);
          snackbarStore.dismiss();
        },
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

  return (
    <>
      <EarlyTestersTable
        universeId={universeId}
        pendingRemovalIds={pendingRemovalIds}
        onRemoveEarlyTester={removeEarlyTester}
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
  );
};

export default CollaboratorPermissionsEarlyTestersContainer;
