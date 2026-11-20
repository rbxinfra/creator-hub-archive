import type { FC } from 'react';
import { useCallback } from 'react';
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
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useDeleteStartPlaceOverrideMutation } from '../../hooks/useStartPlaceOverride';

export type DeleteStartPlaceDialogProps = {
  open: boolean;
  universeId: number;
  rootPlaceName: string;
  onClose: () => void;
};

const DeleteStartPlaceDialog: FC<DeleteStartPlaceDialogProps> = ({
  open,
  universeId,
  rootPlaceName,
  onClose,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    mutateAsync: deleteStartPlace,
    isPending,
    isError,
    reset,
  } = useDeleteStartPlaceOverrideMutation(universeId);

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [reset, onClose]);

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen && !isPending) {
        handleClose();
      }
    },
    [handleClose, isPending],
  );

  const handleDelete = useCallback(async () => {
    try {
      await deleteStartPlace();
      handleClose();
    } catch {
      // `isError` shows the failure in the dialog so the creator can retry.
    }
  }, [deleteStartPlace, handleClose]);

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      size='Small'
      isModal
      hasCloseAffordance
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-medium'>
          <DialogTitle className='text-heading-medium margin-y-none'>
            {tPendingTranslation(
              'Delete player routing?',
              'Title of the dialog that confirms deleting the Player Routing settings',
              translationKey('Heading.DeleteStartPlace', TranslationNamespace.Matchmaking),
              undefined,
              { fallbackToEnglishWhenMissing: true },
            )}
          </DialogTitle>
          <p className='text-body-medium content-default margin-none'>
            {tPendingTranslation(
              "Everyone will start in {placeName}. Your data store won't change.",
              "Body of the dialog that confirms deleting the Player Routing settings. {placeName} is the name of the experience's start place.",
              translationKey('Description.DeleteStartPlace', TranslationNamespace.Matchmaking),
              { placeName: rootPlaceName },
              { fallbackToEnglishWhenMissing: true },
            )}
          </p>
          {isError ? (
            <span className='text-body-medium content-system-alert' role='alert'>
              {tPendingTranslation(
                "Couldn't delete your settings. Try again.",
                'Error shown when deleting the Player Routing settings fails',
                translationKey('Error.StartPlaceDelete', TranslationNamespace.Matchmaking),
                undefined,
                { fallbackToEnglishWhenMissing: true },
              )}
            </span>
          ) : null}
        </DialogBody>
        <DialogFooter className='flex gap-small'>
          <Button
            className='grow basis-0'
            variant='Alert'
            isLoading={isPending}
            isDisabled={isPending}
            onClick={handleDelete}>
            {translate(translationKey('Action.Delete', TranslationNamespace.Controls))}
          </Button>
          <Button
            className='grow basis-0'
            variant='Standard'
            isDisabled={isPending}
            onClick={handleClose}>
            {translate(translationKey('Action.Cancel', TranslationNamespace.Controls))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteStartPlaceDialog;
