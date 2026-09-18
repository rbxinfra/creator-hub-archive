import type { FunctionComponent } from 'react';
import React from 'react';
import { Icon, List, Skeleton } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import type { UserProfile } from './types';
import UserRow from './UserRow';

export type TPlaytesterListProps = {
  users: Array<UserProfile>;
  isLoading: boolean;
  hasError: boolean;
  searchQuery: string;
  selectedUserIds: Set<number>;
  onToggleUser: (userId: number) => void;
};

const SkeletonRowCount = 7;
const SkeletonRowKeys = Array.from({ length: SkeletonRowCount }, (_, index) => `skeleton-${index}`);
const SkeletonAvatarSize = 32;
const SkeletonTitleWidth = 154;
const SkeletonTitleHeight = 18;
const SkeletonMetadataWidth = 78;
const SkeletonMetadataHeight = 15;

const PlaytesterList: FunctionComponent<TPlaytesterListProps> = ({
  users,
  isLoading,
  hasError,
  searchQuery,
  selectedUserIds,
  onToggleUser,
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');

  if (hasError) {
    return (
      <div className='flex grow flex-col items-center justify-center gap-xsmall'>
        <Icon
          name='icon-regular-triangle-exclamation'
          size='XXLarge'
          className='content-emphasis'
        />
        <span className='text-title-large content-emphasis'>
          {translate('Heading.TroubleLoading')}
        </span>
        <span className='text-body-medium content-muted'>
          {translate('Description.RefreshToTryAgain')}
        </span>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        className='flex grow flex-col gap-xsmall clip'
        aria-busy
        aria-label={translate('Label.LoadingUsers')}>
        {SkeletonRowKeys.map((key) => (
          <div key={key} className='flex shrink-0 items-center gap-medium padding-y-xsmall'>
            <Skeleton variant='Circle' width={SkeletonAvatarSize} height={SkeletonAvatarSize} />
            <div className='flex flex-col gap-xsmall'>
              <Skeleton variant='Text' width={SkeletonTitleWidth} height={SkeletonTitleHeight} />
              <Skeleton
                variant='Text'
                width={SkeletonMetadataWidth}
                height={SkeletonMetadataHeight}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (users.length <= 0) {
    return (
      <p className='margin-none text-body-medium content-muted'>
        {searchQuery === ''
          ? translate('Description.NoFriendsYet')
          : translate('Description.NoResultsForSearch', { query: searchQuery })}
      </p>
    );
  }

  return (
    <div className='min-height-0 fill scroll-y padding-small'>
      <List className='flex flex-col gap-medium'>
        {users.map((user) => (
          <UserRow
            key={user.id}
            user={user}
            onClick={() => onToggleUser(user.id)}
            isSelected={selectedUserIds.has(user.id)}
          />
        ))}
      </List>
    </div>
  );
};

export default PlaytesterList;
