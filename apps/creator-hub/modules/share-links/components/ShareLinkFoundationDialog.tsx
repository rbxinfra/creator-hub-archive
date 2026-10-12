import type { FunctionComponent, ReactNode } from 'react';
import { Dialog, DialogContent } from '@rbx/foundation-ui';

// Focusing the first field would open the item search's suggestions over the form.
const focusDialogInsteadOfFirstField = (event: Event) => {
  event.preventDefault();
  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.focus();
  }
};

type TShareLinkFoundationDialogProps = {
  open: boolean;
  onClose: VoidFunction;
  children: ReactNode;
};

const ShareLinkFoundationDialog: FunctionComponent<TShareLinkFoundationDialogProps> = ({
  open,
  onClose,
  children,
}) => (
  <Dialog
    open={open}
    onOpenChange={(isOpen) => {
      if (!isOpen) {
        onClose();
      }
    }}
    isModal
    size='Medium'
    hasCloseAffordance={false}>
    {/* The @rbx/ui Medium dialogs' width; Foundation's Medium alone fits the content (300-480px). */}
    <DialogContent
      className='width-full !max-width-[601px]'
      onOpenAutoFocus={focusDialogInsteadOfFirstField}>
      {children}
    </DialogContent>
  </Dialog>
);

export default ShareLinkFoundationDialog;
