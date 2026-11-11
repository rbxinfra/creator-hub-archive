import { useCallback, useMemo, useState } from 'react';
import {
  Button,
  ContextBanner,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Icon,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useDeleteOnboardingDraft } from '../hooks/useCreatorWalletsApi';
import { useOnboardingAttemptTelemetry } from '../hooks/useOnboardingTelemetry';
import { logWalletDraftBannerClick } from '../utils/walletTelemetry';

interface OnboardingDraftBannerProps {
  onContinue: () => void;
  className?: string;
  dialogOverlayClassName?: string;
}

const OnboardingDraftBanner = ({
  onContinue,
  className,
  dialogOverlayClassName,
}: OnboardingDraftBannerProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const deleteDraft = useDeleteOnboardingDraft();
  const trackAttempt = useOnboardingAttemptTelemetry();
  const copy = useMemo(
    () => ({
      inProgress: tPendingTranslation(
        'You have an application in progress.',
        'Banner on the Roblox Wallet landing page when the creator has an unfinished application.',
        translationKey('Description.WalletApplicationInProgress', TranslationNamespace.Wallet),
      ),
      continue: tPendingTranslation(
        'Continue',
        'Button that resumes an unfinished Roblox Wallet application.',
        translationKey('Action.ContinueWalletDraft', TranslationNamespace.Wallet),
      ),
      deleteDraft: tPendingTranslation(
        'Delete draft',
        'Button that starts deleting an unfinished Roblox Wallet application.',
        translationKey('Action.DeleteWalletDraft', TranslationNamespace.Wallet),
      ),
      dialogTitle: tPendingTranslation(
        'Delete draft?',
        'Heading of the dialog confirming deletion of an unfinished Roblox Wallet application.',
        translationKey('Heading.DeleteWalletDraft', TranslationNamespace.Wallet),
      ),
      dialogBody: tPendingTranslation(
        'Your progress will not be saved. Are you sure you want to delete the draft?',
        'Warns that deleting an unfinished Roblox Wallet application discards progress.',
        translationKey('Description.DeleteWalletDraft', TranslationNamespace.Wallet),
      ),
      confirmDelete: tPendingTranslation(
        'Delete',
        'Button that deletes an unfinished Roblox Wallet application.',
        translationKey('Action.ConfirmDeleteWalletDraft', TranslationNamespace.Wallet),
      ),
      saveDraft: tPendingTranslation(
        'Save draft',
        'Button that keeps an unfinished Roblox Wallet application and closes the dialog.',
        translationKey('Action.SaveWalletDraft', TranslationNamespace.Wallet),
      ),
      close: tPendingTranslation(
        'Close',
        'Accessible label for closing the delete draft dialog.',
        translationKey('Action.CloseDeleteWalletDraft', TranslationNamespace.Wallet),
      ),
      deleteFailed: tPendingTranslation(
        "We couldn't delete your draft. Please try again.",
        'Error shown when an unfinished Roblox Wallet application could not be deleted.',
        translationKey('Error.DeleteWalletDraftFailed', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
  const { mutate, reset } = deleteDraft;
  const handleContinue = useCallback(() => {
    trackAttempt(logWalletDraftBannerClick, { action: 'continue' });
    onContinue();
  }, [onContinue, trackAttempt]);
  const openDeleteDialog = useCallback(() => {
    trackAttempt(logWalletDraftBannerClick, { action: 'delete' });
    reset();
    setIsDeleteDialogOpen(true);
  }, [reset, trackAttempt]);
  const closeDeleteDialog = useCallback(() => setIsDeleteDialogOpen(false), []);
  const keepDraft = useCallback(() => {
    trackAttempt(logWalletDraftBannerClick, { action: 'keep_draft' });
    closeDeleteDialog();
  }, [closeDeleteDialog, trackAttempt]);
  const handleOpenChange = useCallback((isOpen: boolean) => {
    if (!isOpen) {
      setIsDeleteDialogOpen(false);
    }
  }, []);
  const confirmDelete = useCallback(() => {
    trackAttempt(logWalletDraftBannerClick, { action: 'confirm_delete' });
    mutate(undefined, { onSuccess: closeDeleteDialog });
  }, [closeDeleteDialog, mutate, trackAttempt]);

  return (
    <>
      <ContextBanner
        variant='Emphasis'
        isAffixed
        className={className}
        leading={<Icon name='icon-regular-floppy-disk' size='Medium' />}
        trailing={
          <div className='flex gap-small'>
            <Button variant='Emphasis' size='Small' onClick={handleContinue}>
              {copy.continue}
            </Button>
            <Button variant='Alert' size='Small' onClick={openDeleteDialog}>
              {copy.deleteDraft}
            </Button>
          </div>
        }>
        {copy.inProgress}
      </ContextBanner>
      <Dialog
        size='Small'
        open={isDeleteDialogOpen}
        isModal
        hasCloseAffordance
        closeLabel={copy.close}
        onOpenChange={handleOpenChange}>
        <DialogContent overlayClassName={dialogOverlayClassName}>
          <DialogBody>
            <DialogTitle className='text-heading-small margin-top-none margin-bottom-none padding-bottom-none padding-right-xxlarge'>
              {copy.dialogTitle}
            </DialogTitle>
            <p className='text-body-medium content-default margin-none padding-top-xxsmall'>
              {copy.dialogBody}
            </p>
            {deleteDraft.isError && (
              <p
                role='alert'
                className='text-body-small content-system-alert margin-top-small margin-bottom-none'>
                {copy.deleteFailed}
              </p>
            )}
          </DialogBody>
          <DialogFooter className='flex flex-col gap-small padding-top-none'>
            <Button
              variant='Alert'
              size='Medium'
              className='width-full'
              isLoading={deleteDraft.isPending}
              isDisabled={deleteDraft.isPending}
              onClick={confirmDelete}>
              {copy.confirmDelete}
            </Button>
            <Button variant='Standard' size='Medium' className='width-full' onClick={keepDraft}>
              {copy.saveDraft}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default OnboardingDraftBanner;
