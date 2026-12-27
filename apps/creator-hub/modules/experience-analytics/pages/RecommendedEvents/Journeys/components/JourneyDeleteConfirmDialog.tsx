'use memo';

import type { FC } from 'react';
import { useCallback, useState } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useDeleteJourneyConfig } from '../../JourneysCreate/useJourneyConfigStorage';

type JourneyDeleteConfirmDialogProps = {
  readonly journeyName: string | null;
  readonly universeId: number;
  readonly onDismiss: () => void;
};

const JourneyDeleteConfirmDialogContent: FC<{
  journeyName: string;
  universeId: number;
  onDismiss: () => void;
}> = ({ journeyName, universeId, onDismiss }) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const { mutate: deleteJourney, isPending: isDeleting } = useDeleteJourneyConfig(universeId);
  const [deleteError, setDeleteError] = useState(false);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && !isDeleting) {
        onDismiss();
      }
    },
    [isDeleting, onDismiss],
  );

  const handleConfirm = useCallback(() => {
    setDeleteError(false);
    deleteJourney(journeyName, {
      onSuccess: onDismiss,
      onError: () => setDeleteError(true),
    });
  }, [journeyName, onDismiss, deleteJourney]);

  return (
    <Dialog
      open
      onOpenChange={handleOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-y-xsmall'>
          <DialogTitle className='text-heading-medium margin-none'>
            {tPendingTranslation(
              'Delete journey?',
              'Title of the delete journey confirmation dialog',
              translationKey('Dialog.DeleteJourney.Title', TranslationNamespace.Analytics),
            )}
          </DialogTitle>
          <p className='text-body-medium content-default margin-none'>
            {tPendingTranslation(
              'Are you sure you want to delete "{name}"? This action cannot be undone.',
              'Body text of the delete journey confirmation dialog',
              translationKey('Dialog.DeleteJourney.Body', TranslationNamespace.Analytics),
              { name: journeyName },
            )}
          </p>
          {deleteError && (
            <p className='text-body-small content-system-alert margin-none'>
              {tPendingTranslation(
                'Failed to delete. Please try again.',
                'Error message when journey deletion fails',
                translationKey('Error.DeleteJourney', TranslationNamespace.Analytics),
              )}
            </p>
          )}
        </DialogBody>
        <DialogFooter className='flex gap-x-small'>
          <Button
            size='Medium'
            variant='Alert'
            type='button'
            className='fill basis-0'
            isLoading={isDeleting}
            isDisabled={isDeleting}
            onClick={handleConfirm}>
            {tPendingTranslation(
              'Delete',
              'Menu item that deletes the selected tile from the custom dashboard editor canvas.',
              translationKey('Action.Delete', TranslationNamespace.Analytics),
            )}
          </Button>
          <Button
            size='Medium'
            variant='Standard'
            type='button'
            className='fill basis-0'
            isDisabled={isDeleting}
            onClick={onDismiss}>
            {tPendingTranslation(
              'Cancel',
              'Button label for canceling the current action.',
              translationKey('Action.Cancel', TranslationNamespace.Analytics),
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Confirmation for deleting a journey. Unmounted while closed so the
 * interpolated name and any previous error reset on the next open.
 */
const JourneyDeleteConfirmDialog: FC<JourneyDeleteConfirmDialogProps> = ({
  journeyName,
  universeId,
  onDismiss,
}) => {
  if (journeyName == null) {
    return null;
  }

  return (
    <JourneyDeleteConfirmDialogContent
      journeyName={journeyName}
      universeId={universeId}
      onDismiss={onDismiss}
    />
  );
};

export default JourneyDeleteConfirmDialog;
