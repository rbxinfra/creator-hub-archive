import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button, IconButton, Link, SearchInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  getAddPlaytestersMutationOptions,
  getPlaytesterEligibilityQueryOptions,
  getPlaytestersQueryKey,
  getPlaytestersQueryOptions,
  getRemovePlaytestersMutationOptions,
} from '../../queries/developQueries';
import { getSearchUserFriendsQueryOptions } from '../../queries/friendsQueries';
import type { TPublishingOperationStatus } from '../../telemetry/publishingEvents';
import { PublishingOperationStatus } from '../../telemetry/publishingEvents';
import { getInviteErrorTranslationKey } from '../utils/inviteErrorUtils';
import { getCreatorHubCollaboratorsUrl } from './getCreatorHubCollaboratorsUrl';
import useUserProfiles from './hooks/useUserProfiles';
import PlaytesterList from './PlaytesterList';

/** Number of playtesters a share added and removed; both are 0 when the selection was unchanged. */
export type TInviteShareSummary = {
  added: number;
  removed: number;
};

export type TInviteProps = {
  universeId: number;
  userId: number; // Note: this should be the experience owner, who may not be the authed user
  onAddMoreCollaborators?: VoidFunction;
  onManageCollaborators?: VoidFunction;
  onCancel: VoidFunction;
  onShareStart: VoidFunction;
  onShareComplete: (status: TPublishingOperationStatus, summary: TInviteShareSummary) => void;
  onFriendsAvailability?: (hasFriends: boolean | undefined) => void;
  variant?: 'Dialog' | 'Standalone';
};

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ControlsNamespace = 'CreatorDashboard.Controls';
const MAX_COLLABORATORS = 10;
const MAX_SEARCH_LENGTH = 26;
// `SearchInput` and `IconButton` both open a Foundation `group/interactable`, and the state layer
// matches any ancestor group, so hovering the search field tints the clear button. Blanking the
// layer while the button itself is neither hovered nor pressed leaves its own states intact.
const ClearSearchStateLayerReset = '[&:not(:hover):not(:active)>div]:bg-none';
const SEARCH_DEBOUNCE_MS = 300;
const MAX_PROFILE_PAGE_SIZE = 100;
const AddMoreCollaboratorsLinkProps = {
  size: 'Small',
  color: 'Standard',
  underline: 'always',
} as const;

const Invite: FunctionComponent<TInviteProps> = ({
  universeId,
  userId,
  onAddMoreCollaborators,
  onManageCollaborators,
  onCancel,
  onShareStart,
  onShareComplete,
  onFriendsAvailability,
  variant = 'Standalone',
}) => {
  const { translateWithNamespace } = useTranslation();
  const isDialog = variant === 'Dialog';
  const queryClient = useQueryClient();
  const [searchValue, setSearchValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSharing, setIsSharing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isSharingRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isSearchTooLong = searchValue.trim().length > MAX_SEARCH_LENGTH;
  const addMoreCollaboratorsLabel = translateWithNamespace(
    PublishingNamespace,
    'Action.AddMoreCollaborators',
  );

  const clearSearch = useCallback(() => {
    setSearchValue('');
    // Skip the debounce so the full list comes back immediately.
    setSearchQuery('');
    searchInputRef.current?.focus();
  }, []);

  // Radix Dialog dismisses Escape from `document` capture; a React `onKeyDown` would run too late.
  // `window` capture runs first, so Escape clears the field and only closes the dialog when empty.
  useEffect(() => {
    if (searchValue === '') {
      return undefined;
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.target !== searchInputRef.current) {
        return;
      }
      event.stopPropagation();
      clearSearch();
    };
    window.addEventListener('keydown', handleEscape, { capture: true });
    return () => window.removeEventListener('keydown', handleEscape, { capture: true });
  }, [searchValue, clearSearch]);

  // Debounce the input so we search the friend list on a pause rather than on every keystroke.
  useEffect(() => {
    if (isSearchTooLong) {
      return undefined;
    }
    const timeoutId = setTimeout(() => setSearchQuery(searchValue.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeoutId);
  }, [searchValue, isSearchTooLong]);

  const {
    data: playtestersData,
    isLoading: isPlaytestersLoading,
    error: playtestersError,
    refetch: refetchPlaytesters,
  } = useQuery(getPlaytestersQueryOptions(universeId));
  const {
    data: friendsData,
    isLoading: isFriendsLoading,
    error: friendsError,
    refetch: refetchFriends,
  } = useQuery(getSearchUserFriendsQueryOptions(userId, searchQuery));
  const {
    data: allFriendsData,
    isSuccess: isAllFriendsSuccess,
    isError: isAllFriendsError,
    isFetching: isAllFriendsFetching,
  } = useQuery(getSearchUserFriendsQueryOptions(userId, ''));
  const hasReportedFriendsAvailability = useRef(false);

  // Report the unfiltered friend list once each time the invite step is shown.
  useEffect(() => {
    if (onFriendsAvailability === undefined) {
      hasReportedFriendsAvailability.current = false;
      return;
    }
    if (hasReportedFriendsAvailability.current || isAllFriendsFetching) {
      return;
    }
    if (!isAllFriendsSuccess && !isAllFriendsError) {
      return;
    }
    hasReportedFriendsAvailability.current = true;
    if (!isAllFriendsSuccess) {
      onFriendsAvailability(undefined);
      return;
    }
    const hasFriends = (allFriendsData?.PageItems ?? []).some((friend) => friend.id != null);
    onFriendsAvailability(hasFriends);
  }, [
    allFriendsData,
    isAllFriendsError,
    isAllFriendsFetching,
    isAllFriendsSuccess,
    onFriendsAvailability,
  ]);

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
    refetch: refetchProfiles,
  } = useUserProfiles(profileIds);

  const idsToCheck = useMemo(() => {
    const ids = new Set(profileIds);
    for (const id of initialPlaytesterIds) {
      ids.add(id);
    }
    return [...ids];
  }, [profileIds, initialPlaytesterIds]);

  const { data: eligibilityData, isFetching: isEligibilityFetching } = useQuery(
    getPlaytesterEligibilityQueryOptions(universeId, idsToCheck),
  );
  const ineligibleUserIds = useMemo(() => {
    const set = new Set<number>();
    for (const entry of eligibilityData?.playtesters ?? []) {
      if (!entry.isEligible && entry.userId) {
        set.add(entry.userId);
      }
    }
    return set;
  }, [eligibilityData]);

  // Sort playtesters to the top
  const sortedUsers = useMemo(() => {
    const rank = (id: number) => (initialPlaytesterIds.has(id) ? 0 : 1);
    return [...userList].sort((a, b) => rank(a.id) - rank(b.id));
  }, [userList, initialPlaytesterIds]);

  const [selectedPlaytesters, setSelectedPlaytesters] = useState<Set<number> | null>(null);

  const currentSelection = selectedPlaytesters ?? initialPlaytesterIds;

  const selectionCount = useMemo(() => {
    let count = 0;
    for (const id of currentSelection) {
      if (!ineligibleUserIds.has(id)) {
        // Ineligible users are removed on submit so they are excluded from the count
        count++;
      }
    }
    return count;
  }, [currentSelection, ineligibleUserIds]);
  const isSelectionFull = selectionCount >= MAX_COLLABORATORS;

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
      if (ineligibleUserIds.has(playtesterId)) {
        return;
      }
      setSelectedPlaytesters((previous) => {
        const next = new Set(previous ?? initialPlaytesterIds);
        if (next.has(playtesterId)) {
          next.delete(playtesterId);
        } else if (selectionCount < MAX_COLLABORATORS) {
          next.add(playtesterId);
        }
        return next;
      });
    },
    [selectionCount, initialPlaytesterIds, ineligibleUserIds],
  );

  const isMutating = isSharing || isAddPending || isRemovePending;
  const isListLoading =
    isPlaytestersLoading || isFriendsLoading || isProfilesLoading || isEligibilityFetching;
  const loadError = playtestersError ?? friendsError ?? profilesError;
  const hasExistingPlaytesters = initialPlaytesterIds.size > 0;
  const hasNewPlaytesters = [...currentSelection].some((id) => !initialPlaytesterIds.has(id));
  const hasChanges =
    currentSelection.size !== initialPlaytesterIds.size ||
    [...currentSelection].some((id) => !initialPlaytesterIds.has(id));
  const hasNoFriends =
    !isListLoading &&
    !loadError &&
    searchQuery === '' &&
    friendIds.length === 0 &&
    !hasExistingPlaytesters;
  const playtestersQueryKey = useMemo(() => getPlaytestersQueryKey(universeId), [universeId]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refetchPlaytesters(), refetchFriends(), refetchProfiles()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchPlaytesters, refetchFriends, refetchProfiles]);

  const handleAddMoreCollaborators = useCallback(() => {
    onAddMoreCollaborators?.();
    onManageCollaborators?.();
  }, [onAddMoreCollaborators, onManageCollaborators]);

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
    const toRemove = [...initialPlaytesterIds].filter(
      (id) => !currentSelection.has(id) || ineligibleUserIds.has(id),
    );
    const toAdd = [...currentSelection].filter(
      (id) => !initialPlaytesterIds.has(id) && !ineligibleUserIds.has(id),
    );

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
    onShareComplete(status, { added: toAdd.length, removed: toRemove.length });
  }, [
    currentSelection,
    initialPlaytesterIds,
    ineligibleUserIds,
    addPlaytesters,
    removePlaytesters,
    resetAdd,
    resetRemove,
    queryClient,
    playtestersQueryKey,
    onShareStart,
    onShareComplete,
  ]);

  // Creator Hub dialogs lead with the actions and push the link right; Studio keeps actions right.
  const addMoreCollaboratorsLinkClassName = isDialog
    ? 'min-width-0 margin-left-auto text-truncate-end content-muted'
    : 'min-width-0 grow text-truncate-end content-muted';
  const addMoreCollaboratorsLink =
    onManageCollaborators === undefined ? (
      <Link
        {...AddMoreCollaboratorsLinkProps}
        className={addMoreCollaboratorsLinkClassName}
        href={getCreatorHubCollaboratorsUrl(universeId)}
        isExternal={false}
        onClick={onAddMoreCollaborators}>
        {addMoreCollaboratorsLabel}
      </Link>
    ) : (
      <Link
        {...AddMoreCollaboratorsLinkProps}
        className={addMoreCollaboratorsLinkClassName}
        as='button'
        type='button'
        onClick={handleAddMoreCollaborators}>
        {addMoreCollaboratorsLabel}
      </Link>
    );
  const cancelButton = (
    <Button variant='Standard' size='Small' onClick={onCancel} isDisabled={isMutating}>
      {translateWithNamespace(PublishingNamespace, 'Action.Cancel')}
    </Button>
  );
  const shareButton = (
    <Button
      size='Small'
      className='min-width-1200'
      onClick={handleShare}
      isLoading={isMutating}
      isDisabled={isListLoading || isMutating || hasNoFriends || !hasChanges}>
      {!hasExistingPlaytesters || hasNewPlaytesters
        ? translateWithNamespace(PublishingNamespace, 'Action.Invite')
        : translateWithNamespace(ControlsNamespace, 'Action.Save')}
    </Button>
  );

  return (
    <main className='flex height-[560px] max-width-[640px] flex-col'>
      <div
        data-publishing-transition-content
        className='flex min-height-0 fill flex-col gap-small padding-top-small padding-bottom-xxlarge padding-x-none [.studio-webview_&]:padding-top-none'>
        <section className='flex shrink-0 flex-col gap-medium [.studio-webview_&]:padding-x-xxlarge'>
          {addError || removeError ? (
            <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
              {translateWithNamespace(
                PublishingNamespace,
                getInviteErrorTranslationKey(addError ?? removeError),
              )}
            </Alert>
          ) : undefined}
          <div className='flex flex-col gap-xxsmall'>
            <div className='flex items-center gap-small'>
              <h1 className='margin-none text-title-large content-emphasis'>
                {translateWithNamespace(PublishingNamespace, 'Heading.ChooseFriendsToPreview')}
              </h1>
              <Badge
                label={translateWithNamespace(PublishingNamespace, 'Label.UsersOutOfTotal', {
                  number: selectionCount.toString(),
                  maximum: MAX_COLLABORATORS.toString(),
                })}
                variant='Standard'
                shape='Box'
                size='XSmall'
              />
            </div>
            <p className='margin-none text-body-medium content-muted'>
              {translateWithNamespace(PublishingNamespace, 'Description.AddFriendsToPlaytest', {
                number: MAX_COLLABORATORS.toString(),
              })}
            </p>
          </div>
          <SearchInput
            ref={searchInputRef}
            size='Medium'
            variant='Contrast'
            shape='Rounded'
            placeholder={translateWithNamespace(ControlsNamespace, 'Label.Search')}
            aria-label={translateWithNamespace(PublishingNamespace, 'Label.SearchByUser')}
            value={searchValue}
            isDisabled={hasNoFriends}
            onChange={(event) => setSearchValue(event.target.value)}
            trailingIconNode={
              searchValue === '' ? undefined : (
                <IconButton
                  type='button'
                  icon='icon-regular-x'
                  ariaLabel={translateWithNamespace(PublishingNamespace, 'Action.ClearSearch')}
                  variant='Utility'
                  size='XSmall'
                  isCircular
                  className={ClearSearchStateLayerReset}
                  onClick={clearSearch}
                />
              )
            }
            error={
              isSearchTooLong
                ? translateWithNamespace(PublishingNamespace, 'Error.SearchTooLong', {
                    maximum: MAX_SEARCH_LENGTH.toString(),
                  })
                : undefined
            }
          />
        </section>
        <div className='min-height-0 fill scroll-y'>
          <div className='flex min-height-full flex-col [.studio-webview_&]:padding-x-xxlarge'>
            <PlaytesterList
              users={sortedUsers}
              isLoading={isListLoading || isRefreshing}
              hasError={Boolean(loadError) && !isRefreshing}
              searchQuery={searchQuery}
              selectedUserIds={currentSelection}
              ineligibleUserIds={ineligibleUserIds}
              isSelectionFull={isSelectionFull}
              onToggleUser={toggleSelectedPlaytester}
            />
          </div>
        </div>
      </div>
      <footer className='flex shrink-0 items-center gap-small padding-x-xxlarge padding-top-medium padding-bottom-xxlarge [.studio-webview_&]:padding-bottom-none'>
        {loadError || isRefreshing ? (
          <Button
            size='Small'
            className={isDialog ? undefined : 'margin-left-auto'}
            isLoading={isRefreshing}
            isDisabled={isRefreshing}
            onClick={handleRefresh}>
            {translateWithNamespace(PublishingNamespace, 'Action.Refresh')}
          </Button>
        ) : isDialog ? (
          <>
            {shareButton}
            {cancelButton}
            {addMoreCollaboratorsLink}
          </>
        ) : (
          <>
            {addMoreCollaboratorsLink}
            {cancelButton}
            {shareButton}
          </>
        )}
      </footer>
    </main>
  );
};

export default Invite;
