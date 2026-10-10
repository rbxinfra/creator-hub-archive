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
  ineligibleUserIds: Set<number>;
  isSelectionFull: boolean;
  onToggleUser: (userId: number) => void;
};

const SkeletonRowCount = 7;
const SkeletonRowKeys = Array.from({ length: SkeletonRowCount }, (_, index) => `skeleton-${index}`);
// Matches Avatar size='Small'
const SkeletonAvatarSize = 32;
const SkeletonTitleWidth = 154;
const SkeletonTitleHeight = 14;
const SkeletonMetadataWidth = 78;
const SkeletonMetadataHeight = 12;

const PlaytesterList: FunctionComponent<TPlaytesterListProps> = ({
  users,
  isLoading,
  hasError,
  searchQuery,
  selectedUserIds,
  ineligibleUserIds,
  isSelectionFull,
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
    // Mirror UserRow / ListItem padding and gaps so rows do not jump when data lands.
    return (
      <div
        className='min-height-0 fill padding-y-small'
        aria-busy
        aria-label={translate('Label.LoadingUsers')}>
        <div className='flex flex-col'>
          {SkeletonRowKeys.map((key) => (
            <div key={key} className='flex shrink-0 gap-medium padding-x-medium padding-y-large'>
              <div className='flex flex-col items-center'>
                <Skeleton variant='Circle' width={SkeletonAvatarSize} height={SkeletonAvatarSize} />
              </div>
              <div className='flex fill flex-col justify-center gap-xsmall'>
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
      </div>
    );
  }

  return (
    <div className='min-height-0 fill padding-y-small'>
      {users.length <= 0 ? (
        <p className='margin-none text-body-medium content-muted'>
          {searchQuery === ''
            ? translate('Description.NoFriendsYet')
            : translate('Description.NoResultsForSearch', { query: searchQuery })}
        </p>
      ) : (
        <List className='flex flex-col'>
          {users.map((user) => {
            const isSelected = selectedUserIds.has(user.id);
            const isIneligible = ineligibleUserIds.has(user.id);
            return (
              <UserRow
                key={user.id}
                user={user}
                onClick={() => onToggleUser(user.id)}
                isSelected={isSelected}
                isIneligible={isIneligible}
                isDisabled={isIneligible || (isSelectionFull && !isSelected)}
              />
            );
          })}
        </List>
      )}
    </div>
  );
};

export default PlaytesterList;
