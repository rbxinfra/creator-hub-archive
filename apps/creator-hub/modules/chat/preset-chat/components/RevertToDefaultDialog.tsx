import { type FunctionComponent, useCallback } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type RevertToDefaultDialogProps = {
  open: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

const RevertToDefaultDialog: FunctionComponent<RevertToDefaultDialogProps> = ({
  open,
  onConfirm,
  onClose,
}) => {
  const { translateWithNamespace } = useTranslation();

  const heading = translateWithNamespace(
    TranslationNamespace.PresetChat,
    'Heading.RevertToDefault',
  );

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        onClose();
      }
    },
    [onClose],
  );

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      size='Medium'
      isModal
      hasDescription
      hasCloseAffordance
      closeLabel={translateWithNamespace(TranslationNamespace.Controls, 'Action.Close')}>
      <DialogContent>
        <DialogBody>
          <DialogTitle className='text-heading-small content-emphasis margin-y-none'>
            {heading}
          </DialogTitle>
          <p className='text-body-medium content-default margin-none padding-right-xxlarge'>
            {translateWithNamespace(TranslationNamespace.PresetChat, 'Description.RevertToDefault')}
          </p>
        </DialogBody>
        <DialogFooter className='flex gap-small'>
          <Button className='fill basis-0' variant='Alert' size='Medium' onClick={onConfirm}>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.Delete')}
          </Button>
          <Button className='fill basis-0' variant='Standard' size='Medium' onClick={onClose}>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RevertToDefaultDialog;
