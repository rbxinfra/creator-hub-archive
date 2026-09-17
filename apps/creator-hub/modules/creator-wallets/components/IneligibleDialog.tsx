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

interface IneligibleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  overlayClassName?: string;
}

const IneligibleDialog = ({ open, onOpenChange, overlayClassName }: IneligibleDialogProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const closeLabel = tPendingTranslation(
    'Close',
    'Accessible label for closing the wallet ineligibility dialog.',
    translationKey('Action.CloseIneligibleDialog', TranslationNamespace.Wallet),
  );
  const title = tPendingTranslation(
    "You're not eligible for Roblox Wallet",
    'Heading shown when the backend says a creator cannot open a wallet.',
    translationKey('Heading.WalletIneligible', TranslationNamespace.Wallet),
  );
  const body = tPendingTranslation(
    'Sorry, you are currently ineligible for Roblox Wallet.',
    'Explanation shown when the backend says a creator cannot open a wallet.',
    translationKey('Description.WalletIneligible', TranslationNamespace.Wallet),
  );
  const confirmLabel = tPendingTranslation(
    'Confirm',
    'Button that dismisses the wallet ineligibility dialog.',
    translationKey('Action.ConfirmIneligible', TranslationNamespace.Wallet),
  );

  return (
    <Dialog
      size='Medium'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={closeLabel}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onOpenChange(false);
        }
      }}>
      <DialogContent overlayClassName={overlayClassName}>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none padding-right-xxlarge'>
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

export default IneligibleDialog;
