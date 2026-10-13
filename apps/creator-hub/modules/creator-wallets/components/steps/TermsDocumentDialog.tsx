import { Dialog, DialogBody, DialogContent, DialogTitle } from '@rbx/foundation-ui';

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
}: TermsDocumentDialogProps) => (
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
    </DialogContent>
  </Dialog>
);

export default TermsDocumentDialog;
