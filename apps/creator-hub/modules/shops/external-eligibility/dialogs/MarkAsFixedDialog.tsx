import { useCallback, useMemo } from 'react';
import { Button, DialogBody, DialogContent, DialogFooter, DialogTitle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { closeDialog, openDialog } from '@modules/monetization-shared/dialog/actions';
import { pluralize } from '@modules/monetization-shared/pluralize';
import type { ShopItem } from '../../types';

type Props = {
  items: ShopItem[];
  onConfirm: () => void;
  onClose: () => void;
};

function MarkAsFixedDialogContent({ items, onConfirm, onClose }: Props) {
  const { translate } = useTranslation();
  const formattedCount = useMemo(
    () => new Intl.NumberFormat().format(items.length),
    [items.length],
  );
  const countArgs = { count: formattedCount };

  const markAsFixedDialogTitle = pluralize(
    items.length,
    translate('Heading.MarkAsFixedSingle', countArgs),
    translate('Heading.MarkAsFixedMultiple', countArgs),
  );
  const markAsFixedDialogBody = pluralize(
    items.length,
    translate('Message.MarkAsFixedWarningSingle'),
    translate('Message.MarkAsFixedWarningMultiple'),
  );

  const handleConfirm = useCallback(() => {
    onConfirm();
    onClose();
  }, [onClose, onConfirm]);

  return (
    <DialogContent className='!min-width-[280px] width-full'>
      <DialogBody className='flex flex-col gap-y-xsmall'>
        <DialogTitle className='text-heading-small margin-y-none padding-bottom-xsmall'>
          {markAsFixedDialogTitle}
        </DialogTitle>
        <span className='text-body-medium content-default margin-none'>
          {markAsFixedDialogBody}
        </span>
      </DialogBody>
      <DialogFooter className='flex flex-col gap-small small:flex-row'>
        <Button
          variant='Emphasis'
          size='Medium'
          className='fill small:basis-0'
          onClick={handleConfirm}>
          {translate('Action.Confirm')}
        </Button>
        <Button variant='Standard' size='Medium' className='fill small:basis-0' onClick={onClose}>
          {translate('Action.Cancel')}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

const TranslatedMarkAsFixedDialogContent = withTranslation(MarkAsFixedDialogContent, [
  TranslationNamespace.PersonalizedShop,
  TranslationNamespace.Creations,
]);

export function openMarkAsFixedDialog(params: Omit<Props, 'onClose'>) {
  openDialog({
    content: <TranslatedMarkAsFixedDialogContent {...params} onClose={closeDialog} />,
  });
}
