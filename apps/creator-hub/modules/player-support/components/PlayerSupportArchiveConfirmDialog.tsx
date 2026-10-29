import type { FunctionComponent } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

interface PlayerSupportArchiveConfirmDialogProps {
  open: boolean;
  count?: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

const PlayerSupportArchiveConfirmDialog: FunctionComponent<
  PlayerSupportArchiveConfirmDialogProps
> = ({ open, count = 1, onOpenChange, onConfirm }) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PlayerFeedback);

  const isSingle = count === 1;
  const title = isSingle
    ? translate('Heading.PlayerSupport.ConfirmArchive')
    : translate('Heading.PlayerSupport.ConfirmArchiveMultiple');
  const description = isSingle
    ? translate('Description.PlayerSupport.ConfirmArchiveDesc')
    : translate('Description.PlayerSupport.ConfirmArchiveMultipleDesc', {
        count: String(count),
      });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      isModal
      size='Medium'
      hasCloseAffordance={false}>
      <DialogContent
        className='width-full'
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.target instanceof HTMLElement) {
            event.target.focus();
          }
        }}>
        <DialogBody className='gap-xsmall flex flex-col'>
          <DialogTitle className='text-heading-small margin-y-none padding-bottom-xsmall'>
            {title}
          </DialogTitle>
          <span className='content-default text-body-medium'>{description}</span>
        </DialogBody>
        <DialogFooter className='gap-small flex flex-row'>
          <Button
            variant='Standard'
            size='Medium'
            className='grow-1 basis-0'
            onClick={() => onOpenChange(false)}>
            {translate('Action.Cancel')}
          </Button>
          <Button variant='Emphasis' size='Medium' className='grow-1 basis-0' onClick={onConfirm}>
            {translate('Action.PlayerSupport.Archive')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PlayerSupportArchiveConfirmDialog;
