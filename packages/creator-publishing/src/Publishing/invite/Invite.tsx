import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, SearchInput } from '@rbx/foundation-ui';
import { Translate, useTranslationWithNamespace } from '@rbx/intl';
import {
  getAddPlaytestersMutationOptions,
  getPlaytestersQueryKey,
  getPlaytestersQueryOptions,
  getRemovePlaytestersMutationOptions,
} from '../../queries/developQueries';
import { getSearchUserFriendsQueryOptions } from '../../queries/friendsQueries';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import { PublishingOperationStatus } from '../../telemetry/publishingEvents';
import useUserProfiles from './hooks/useUserProfiles';
import PlaytesterTable from './PlaytesterTable';

export type TInviteProps = {
  universeId: number;
  userId: number; // Note: this should be the experience owner, who may not be the authed user
  onCancel: VoidFunction;
  onShareStart: VoidFunction;
  onShareComplete: (status: TPublishingOperationStatus) => void;
};

const MAX_COLLABORATORS = 10;
const SEARCH_DEBOUNCE_MS = 300;
const MAX_PROFILE_PAGE_SIZE = 100;

const Invite: FunctionComponent<TInviteProps> = ({
  universeId,
  userId,
  onCancel,
  onShareStart,
  onShareComplete,
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');
  const queryClient = useQueryClient();
  const [searchValue, setSearchValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSharing, setIsSharing] = useState(false);
  const isSharingRef = useRef(false);

  // Debounce the input so we search the friend list on a pause rather than on every keystroke.
  useEffect(() => {
    const timeoutId = setTimeout(() => setSearchQuery(searchValue.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeoutId);
  }, [searchValue]);

  const {
    data: playtestersData,
    isLoading: isPlaytestersLoading,
    error: playtestersError,
  } = useQuery(getPlaytestersQueryOptions(universeId));
  const {
    data: friendsData,
    isLoading: isFriendsLoading,
    error: friendsError,
  } = useQuery(getSearchUserFriendsQueryOptions(userId, searchQuery));
  const friendIds = useMemo(
    () =>
      (friendsData?.PageItems ?? [])
        .map((friend) => friend.id)
        .filter((id): id is number => id != null),
    [friendsData],
  );

  const initialPlaytesterIds = useMemo(
    () => new Set(playtestersData?.playtesters ?? []),
    [playtestersData],
  );

  // We always show all the playtesters first even if they aren't returned on the first page
  // of the friends list, if there's no search query
  const profileIds = useMemo(() => {
    if (searchQuery !== '') {
      return friendIds.slice(0, MAX_PROFILE_PAGE_SIZE);
    }
    const playtesterIds = [...initialPlaytesterIds];
    const nonPlaytesterFriendIds = friendIds.filter((id) => !initialPlaytesterIds.has(id));
    return [...playtesterIds, ...nonPlaytesterFriendIds].slice(0, MAX_PROFILE_PAGE_SIZE);
  }, [searchQuery, friendIds, initialPlaytesterIds]);

  const {
    data: userList,
    isLoading: isProfilesLoading,
    error: profilesError,
  } = useUserProfiles(profileIds);

  // Sort playtesters to the top
  const sortedUsers = useMemo(() => {
    const rank = (id: number) => (initialPlaytesterIds.has(id) ? 0 : 1);
    return [...userList].sort((a, b) => rank(a.id) - rank(b.id));
  }, [userList, initialPlaytesterIds]);

  const [selectedPlaytesters, setSelectedPlaytesters] = useState<Set<number> | null>(null);

  const currentSelection = selectedPlaytesters ?? initialPlaytesterIds;

  const {
    mutateAsync: addPlaytesters,
    isPending: isAddPending,
    error: addError,
    reset: resetAdd,
  } = useMutation(getAddPlaytestersMutationOptions(universeId));
  const {
    mutateAsync: removePlaytesters,
    isPending: isRemovePending,
    error: removeError,
    reset: resetRemove,
  } = useMutation(getRemovePlaytestersMutationOptions(universeId));

  const toggleSelectedPlaytester = useCallback(
    (playtesterId: number) => {
      setSelectedPlaytesters((previous) => {
        const next = new Set(previous ?? initialPlaytesterIds);
        if (next.has(playtesterId)) {
          next.delete(playtesterId);
        } else if (next.size < MAX_COLLABORATORS) {
          next.add(playtesterId);
        }
        return next;
      });
    },
    [initialPlaytesterIds],
  );

  const isMutating = isSharing || isAddPending || isRemovePending;
  const isListLoading = isPlaytestersLoading || isFriendsLoading || isProfilesLoading;
  const loadError = playtestersError ?? friendsError ?? profilesError;
  const playtestersQueryKey = useMemo(() => getPlaytestersQueryKey(universeId), [universeId]);

  const handleShare = useCallback(async () => {
    if (isSharingRef.current) {
      return;
    }
    isSharingRef.current = true;
    setIsSharing(true);
    onShareStart();

    // Clears errors
    resetAdd();
    resetRemove();

    // There's one endpoint to remove playtesters and one to add them, so we calculate the diff
    // and then call these in sequence
    const toRemove = [...initialPlaytesterIds].filter((id) => !currentSelection.has(id));
    const toAdd = [...currentSelection].filter((id) => !initialPlaytesterIds.has(id));

    let status: TPublishingOperationStatus = PublishingOperationStatus.Success;
    try {
      if (toRemove.length > 0) {
        await removePlaytesters(toRemove);
      }
      if (toAdd.length > 0) {
        await addPlaytesters(toAdd);
      }
    } catch {
      status = PublishingOperationStatus.Failure;
    }

    try {
      await queryClient.invalidateQueries({ queryKey: playtestersQueryKey });
    } catch {
      // Cache refresh is best effort and does not change the mutation outcome.
    }

    isSharingRef.current = false;
    setIsSharing(false);
    onShareComplete(status);
  }, [
    currentSelection,
    initialPlaytesterIds,
    addPlaytesters,
    removePlaytesters,
    resetAdd,
    resetRemove,
    queryClient,
    playtestersQueryKey,
    onShareStart,
    onShareComplete,
  ]);

  return (
    <div className='flex flex-col height-full'>
      <SearchInput
        className='shrink-0'
        shape='Pill'
        placeholder={translate('Label.SearchByUser')}
        aria-label={translate('Label.SearchByUser')}
        value={searchValue}
        onChange={(event) => setSearchValue(event.target.value)}
      />
      <div className='flex items-center gap-small shrink-0'>
        <h1 className='text-title-large'>
          <Translate
            translationKey='Description.InviteFriends'
            namespace='CreatorDashboard.Publishing'
            args={{ number: MAX_COLLABORATORS.toString() }}
          />
        </h1>
        <Badge
          label={translate('Label.UsersOutOfTotal', {
            number: currentSelection.size.toString(),
            maximum: MAX_COLLABORATORS.toString(),
          })}
          variant='Standard'
          shape='Box'
          size='XSmall'
        />
      </div>
      <PlaytesterTable
        users={sortedUsers}
        isLoading={isListLoading}
        error={loadError}
        selectedUserIds={currentSelection}
        onToggleUser={toggleSelectedPlaytester}
      />
      <div className='flex gap-small justify-end padding-top-xxlarge shrink-0'>
        <Button
          size='Small'
          onClick={handleShare}
          isLoading={isMutating}
          isDisabled={Boolean(loadError) || isListLoading || isMutating}>
          {translate('Action.Share')}
        </Button>
        <Button variant='Standard' size='Small' onClick={onCancel} isDisabled={isMutating}>
          {translate('Action.Cancel')}
        </Button>
      </div>
      {addError || removeError ? (
        <p className='content-system-alert'>{translate('Description.FailedToInvite')}</p>
      ) : undefined}
    </div>
  );
};

export default Invite;
