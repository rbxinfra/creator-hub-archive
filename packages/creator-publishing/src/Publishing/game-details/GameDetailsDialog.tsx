import React, { type FunctionComponent } from 'react';
import { Dialog, DialogBody, DialogContent, DialogTitle } from '@rbx/foundation-ui';
import { Translate, useTranslationWithNamespace } from '@rbx/intl';
import GameDetailsForm, { type TGameDetailsFromProps } from './GameDetailsForm';

export type TGameDetailsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & TGameDetailsFromProps;

const GameDetailsDialog: FunctionComponent<TGameDetailsDialogProps> = ({
  open,
  onOpenChange,
  ...formProps
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size='Large'
      isModal
      hasCloseAffordance
      closeLabel={translate('Action.Close')}
      hasMarginBottom={false}>
      <DialogContent className='flex height-[560px] width-full flex-col clip'>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-none padding-bottom-large'>
            <Translate
              namespace='CreatorDashboard.Publishing'
              translationKey='Heading.GameDetails'
            />
          </DialogTitle>
          <GameDetailsForm {...formProps} variant='Dialog' />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
};

export default GameDetailsDialog;
