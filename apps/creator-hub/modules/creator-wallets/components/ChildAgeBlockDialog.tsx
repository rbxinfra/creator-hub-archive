import {
  Button,
  Dialog,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogFooter,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

interface ChildAgeBlockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  overlayClassName?: string;
}

const ChildAgeBlockDialog = ({
  open,
  onOpenChange,
  overlayClassName,
}: ChildAgeBlockDialogProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const closeLabel = tPendingTranslation(
    'Close',
    'Accessible label for closing the wallet age dialog.',
    translationKey('Action.CloseAgeDialog', TranslationNamespace.Wallet),
  );
  const title = tPendingTranslation(
    'Age requirement not met',
    'Heading shown when a creator does not meet the wallet age requirement.',
    translationKey('Heading.AgeRequirementNotMet', TranslationNamespace.Wallet),
  );
  const body = tPendingTranslation(
    'You must be at least 13 years old to open a Roblox Wallet account.',
    'Explanation shown when a creator does not meet the wallet age requirement.',
    translationKey('Description.WalletAgeRequirement', TranslationNamespace.Wallet),
  );
  const confirmLabel = tPendingTranslation(
    'OK',
    'Button that dismisses the wallet age dialog.',
    translationKey('Action.ConfirmAgeDialog', TranslationNamespace.Wallet),
  );
  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog
      size='Medium'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={closeLabel}
      onOpenChange={handleClose}>
      <DialogContent overlayClassName={overlayClassName}>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none'>
            {title}
          </DialogTitle>
          <div className='text-body-medium content-default'>{body}</div>
        </DialogBody>
        <DialogFooter className='flex padding-top-large'>
          <Button variant='Emphasis' className='width-full' onClick={() => onOpenChange(false)}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ChildAgeBlockDialog;
