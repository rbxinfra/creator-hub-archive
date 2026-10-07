import { useCallback } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';

interface TermsDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  closeLabel: string;
}

const TermsDocumentDialog = ({
  open,
  onOpenChange,
  title,
  body,
  closeLabel,
}: TermsDocumentDialogProps) => {
  const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <Dialog
      size='Large'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={closeLabel}
      onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none padding-right-xxlarge'>
            {title}
          </DialogTitle>
          <p className='text-body-medium content-default margin-none [white-space:pre-line]'>
            {body}
          </p>
        </DialogBody>
        <DialogFooter className='flex justify-end padding-top-large'>
          <Button variant='Standard' size='Medium' onClick={handleClose}>
            {closeLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TermsDocumentDialog;
