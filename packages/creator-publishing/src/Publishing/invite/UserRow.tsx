import type { FunctionComponent } from 'react';
import React from 'react';
import { Avatar, Icon, TableCell, TableRow } from '@rbx/foundation-ui';
import type { UserProfile } from './types';

export type TUserRowProps = {
  user: UserProfile;
  onClick: () => void;
  isSelected: boolean;
};

const UserRow: FunctionComponent<TUserRowProps> = ({ user, onClick, isSelected }) => {
  return (
    <TableRow onClick={onClick} className='cursor-pointer' isHoverable>
      <TableCell className='width-fit !padding-x-none'>
        <div className='flex'>
          <Avatar src={user.avatarHeadshotUrl} size='Large' alt={user.displayName} />
        </div>
      </TableCell>
      <TableCell className='width-full gap-large'>
        <div className='flex gap-xxsmall flex-col'>
          <div className='text-title-small content-emphasis'>{user.displayName}</div>
          <div className='text-body-small content-default'>{user.username}</div>
        </div>
      </TableCell>
      <TableCell className='width-fit !padding-x-none'>
        <div className='flex'>{isSelected && <Icon size='Medium' name='icon-filled-check' />}</div>
      </TableCell>
    </TableRow>
  );
};

export default UserRow;
