import type { FunctionComponent } from 'react';
import React from 'react';
import { Avatar, ListItem, ListItemTrailingIcon } from '@rbx/foundation-ui';
import type { UserProfile } from './types';

export type TUserRowProps = {
  user: UserProfile;
  onClick: () => void;
  isSelected: boolean;
};

const UserRow: FunctionComponent<TUserRowProps> = ({ user, onClick, isSelected }) => {
  return (
    <ListItem
      isContained
      size='Small'
      divider='None'
      title={user.displayName}
      metadata={user.username}
      leading={<Avatar src={user.avatarHeadshotUrl} size='Small' alt='' />}
      trailing={isSelected ? <ListItemTrailingIcon name='icon-filled-check' /> : undefined}
      onSelect={onClick}
      // The padding on the inner containers is not exposed, so we do this to match the designs...
      className='radius-medium padding-x-small [&_.padding-y-large]:padding-y-medium'
    />
  );
};

export default UserRow;
