import { useCallback, useMemo } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useDeleteOnboardingDraft } from '../hooks/useCreatorWalletsApi';

interface ContinueApplicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: () => void;
  /** Runs after the saved draft is deleted. */
  onStartNewApplication: () => void;
  draftSavedAt?: Date;
  overlayClassName?: string;
}

const DraftDateFormatOptions: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
};

const ContinueApplicationDialog = ({
  open,
  onOpenChange,
  onContinue,
  onStartNewApplication,
  draftSavedAt,
  overlayClassName,
}: ContinueApplicationDialogProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { locale } = useLocalization();
  const deleteDraft = useDeleteOnboardingDraft();
  const formattedDraftDate = useMemo(
    () =>
      draftSavedAt
        ? new Intl.DateTimeFormat(locale ?? undefined, DraftDateFormatOptions).format(draftSavedAt)
        : undefined,
    [draftSavedAt, locale],
  );
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'Continue application?',
        'Heading of the dialog asking whether to resume an unfinished Roblox Wallet application.',
        translationKey('Heading.ContinueWalletApplication', TranslationNamespace.Wallet),
      ),
      body:
        formattedDraftDate === undefined
          ? tPendingTranslation(
              'We found a saved draft. Would you like to continue with that one or start over?',
              'Asks whether to resume an unfinished Roblox Wallet application or start a new one.',
              translationKey('Description.ContinueWalletDraft', TranslationNamespace.Wallet),
            )
          : tPendingTranslation(
              'We found a saved draft from {date}. Would you like to continue with that one or start over?',
              'Asks whether to resume an unfinished Roblox Wallet application or start a new one. {date} is when the draft was last saved, for example "Oct 8, 2026".',
              translationKey(
                'Description.ContinueWalletDraftFromDate',
                TranslationNamespace.Wallet,
              ),
              { date: formattedDraftDate },
            ),
      continue: tPendingTranslation(
        'Continue',
        'Button that resumes an unfinished Roblox Wallet application.',
        translationKey('Action.ContinueWalletDraft', TranslationNamespace.Wallet),
      ),
      newApplication: tPendingTranslation(
        'New application',
        'Button that discards an unfinished Roblox Wallet application and starts a new one.',
        translationKey('Action.NewWalletApplication', TranslationNamespace.Wallet),
      ),
      close: tPendingTranslation(
        'Close',
        'Accessible label for closing the continue application dialog.',
        translationKey('Action.CloseContinueWalletApplication', TranslationNamespace.Wallet),
      ),
      startNewFailed: tPendingTranslation(
        "We couldn't delete your draft. Please try again.",
        'Error shown when an unfinished Roblox Wallet application could not be deleted.',
        translationKey('Error.DeleteWalletDraftFailed', TranslationNamespace.Wallet),
      ),
    }),
    [formattedDraftDate, tPendingTranslation],
  );
  const { mutate, reset } = deleteDraft;
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        reset();
        onOpenChange(false);
      }
    },
    [onOpenChange, reset],
  );
  const handleContinue = useCallback(() => {
    onOpenChange(false);
    onContinue();
  }, [onContinue, onOpenChange]);
  const handleStartNewApplication = useCallback(() => {
    mutate(undefined, {
      onSuccess: () => {
        onOpenChange(false);
        onStartNewApplication();
      },
    });
  }, [mutate, onOpenChange, onStartNewApplication]);

  return (
    <Dialog
      size='Medium'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={copy.close}
      onOpenChange={handleOpenChange}>
      <DialogContent overlayClassName={overlayClassName}>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none padding-right-xxlarge'>
            {copy.title}
          </DialogTitle>
          <p className='text-body-medium content-default margin-none'>{copy.body}</p>
          {deleteDraft.isError && (
            <p
              role='alert'
              className='text-body-small content-system-alert margin-top-small margin-bottom-none'>
              {copy.startNewFailed}
            </p>
          )}
        </DialogBody>
        <DialogFooter className='flex gap-small padding-top-large'>
          <Button
            variant='Emphasis'
            size='Medium'
            className='fill'
            isDisabled={deleteDraft.isPending}
            onClick={handleContinue}>
            {copy.continue}
          </Button>
          <Button
            variant='Standard'
            size='Medium'
            className='fill'
            isLoading={deleteDraft.isPending}
            isDisabled={deleteDraft.isPending}
            onClick={handleStartNewApplication}>
            {copy.newApplication}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ContinueApplicationDialog;
