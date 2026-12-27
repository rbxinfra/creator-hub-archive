import React, { type FunctionComponent } from 'react';
import { Dialog, DialogBody, DialogContent, DialogTitle } from '@rbx/foundation-ui';
import { Translate, useTranslationWithNamespace } from '@rbx/intl';
import Invite, { type TInviteProps } from './Invite';

export type TInviteDialogProps = TInviteProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasCloseAffordance: boolean;
};

const InviteDialog: FunctionComponent<TInviteDialogProps> = ({
  open,
  onOpenChange,
  hasCloseAffordance,
  onFriendsAvailability,
  ...inviteProps
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size='Large'
      isModal
      hasCloseAffordance={hasCloseAffordance}
      closeLabel={translate('Action.Close')}>
      <DialogContent className='width-full'>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-none padding-bottom-large'>
            <Translate
              namespace='CreatorDashboard.Publishing'
              translationKey='Heading.InviteEarlyTesters'
            />
          </DialogTitle>
          <Invite
            {...inviteProps}
            variant='Dialog'
            onFriendsAvailability={open ? onFriendsAvailability : undefined}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
};

export default InviteDialog;
