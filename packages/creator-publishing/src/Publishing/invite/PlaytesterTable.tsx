import type { FunctionComponent } from 'react';
import React from 'react';
import { ProgressCircle, Table, TableBody } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import type { UserProfile } from './types';
import UserRow from './UserRow';

export type TPlaytesterTableProps = {
  users: Array<UserProfile>;
  isLoading: boolean;
  error: Error | null;
  selectedUserIds: Set<number>;
  onToggleUser: (userId: number) => void;
};

const PlaytesterTable: FunctionComponent<TPlaytesterTableProps> = ({
  users,
  isLoading,
  error,
  selectedUserIds,
  onToggleUser,
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');
  if (isLoading) {
    return (
      <div className='flex justify-center'>
        <ProgressCircle variant='Indeterminate' ariaLabel={translate('Label.LoadingUsers')} />
      </div>
    );
  }
  if (error) {
    return (
      <div className='content-muted text-align-x-center padding-large'>
        {translate('Description.FailedToLoadUsers')}
      </div>
    );
  }
  if (users.length <= 0) {
    return (
      <div className='content-muted text-align-x-center padding-large'>
        {translate('Description.NoUsersFound')}
      </div>
    );
  }

  return (
    <div className='scroll-y [max-height:360px] [scrollbar-width:none]'>
      <Table>
        <TableBody>
          {users.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              onClick={() => onToggleUser(user.id)}
              isSelected={selectedUserIds.has(user.id)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default PlaytesterTable;
