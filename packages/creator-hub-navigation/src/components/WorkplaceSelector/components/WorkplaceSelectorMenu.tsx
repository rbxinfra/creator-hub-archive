import React, { useCallback, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Button,
  IconButton,
  Menu,
  MenuItem,
  MenuLeading,
  MenuTrailing,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SearchInput,
  clsx,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ThumbnailTypes } from '@rbx/thumbnails';
import {
  CreatorType,
  type TSorts,
  type TWorkspace,
} from '../../../providers/WorkspaceProvider/constants';
import useGetWorkspaceThumbnail from '../../../queries/useGetWorkspaceThumbnail';
import useProductUrls from '../../../utils/useProductUrls';
import { FoundationSortMenu } from './SortMenu';

// 450px on a tall screen. On a phone, stay inside the space Radix measured
// between this popover and the viewport edge.
const MENU_MAX_HEIGHT_CLASS =
  'max-height-[min(450px,var(--radix-popover-content-available-height))]';
const MENU_WIDTH_CLASS = 'shrink-0 width-[min(262px,var(--radix-popover-content-available-width))]';
// Search and sort appear at 10 creators: the personal workspace plus 9 groups.
const CREATORS_BEFORE_SEARCH = 10;
// The sort button sits inside the workspace menu by padding-small (8px) plus the 1px stroke.
const SORT_MENU_EDGE_OFFSET = 9;
// That inset, plus gap-small (8px), so the cards clear each other.
const SORT_MENU_SIDE_OFFSET = SORT_MENU_EDGE_OFFSET + 8;
// Same 6px thin scrollbar as useScrollStyles. Foundation has no scrollbar size token.
// Styling ::-webkit-scrollbar makes it take layout space, so it sits beside the gear.
const LIST_SCROLLBAR_CLASS =
  '[scrollbar-color:grey_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar-thumb]:rounded-[10rem] [&::-webkit-scrollbar-thumb]:bg-[grey] [&::-webkit-scrollbar-track]:bg-transparent';

const workspaceMatchesSearch = (workspace: TWorkspace, searchText: string): boolean => {
  if (searchText === '') {
    return true;
  }
  return (workspace.creatorName ?? '').toLowerCase().includes(searchText.toLowerCase());
};

const workspaceKey = (workspace: TWorkspace) => `${workspace.creatorType}-${workspace.creatorId}`;

const useWorkspaceThumbnailSrc = (workspace: TWorkspace): string | undefined => {
  const thumbnailType =
    workspace.creatorType === CreatorType.Group
      ? ThumbnailTypes.groupIcon
      : ThumbnailTypes.avatarHeadshot;
  const { data, isLoading, isError } = useGetWorkspaceThumbnail(
    thumbnailType,
    workspace.creatorId ?? 0,
  );
  return !isLoading && !isError ? (data ?? undefined) : undefined;
};

type TWorkspaceMenuRowProps = {
  workspace: TWorkspace;
  currentWorkspace: TWorkspace;
  youLabel: string;
  settingsLabel: string;
  settingsHref: string;
  rowRef: React.Ref<HTMLDivElement>;
  isFallbackTabStop: boolean;
  onClose: () => void;
  onSelect: (workspace: TWorkspace) => void;
};

const WorkspaceMenuRow = ({
  workspace,
  currentWorkspace,
  youLabel,
  settingsLabel,
  settingsHref,
  rowRef,
  isFallbackTabStop,
  onClose,
  onSelect,
}: TWorkspaceMenuRowProps) => {
  const isSelected =
    workspace.creatorType === currentWorkspace.creatorType &&
    workspace.creatorId === currentWorkspace.creatorId;
  const isUser = workspace.creatorType === CreatorType.User;
  const isGroup = workspace.creatorType === CreatorType.Group;
  const showGear = isSelected && isGroup;
  const thumbnailSrc = useWorkspaceThumbnailSrc(workspace);
  const onRowSelect = useCallback(() => {
    if (isSelected) {
      onClose();
      return;
    }
    onSelect(workspace);
  }, [isSelected, onClose, onSelect, workspace]);
  const onGearClick = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      onClose();
    },
    [onClose],
  );
  const isExternalSettingsLink = /^https?:\/\//.test(settingsHref);
  const rowContainerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!isFallbackTabStop) {
      return;
    }
    // Roving focus only tabs to the checked row. Search can hide that row.
    rowContainerRef.current
      ?.querySelector<HTMLElement>('[role="menuitemcheckbox"], [role="menuitem"]')
      ?.setAttribute('tabindex', '0');
  });

  return (
    <div ref={isSelected ? rowRef : rowContainerRef} className='relative'>
      <MenuItem
        isChecked={isSelected}
        leading={
          <MenuLeading
            alt={workspace.creatorName ?? ''}
            src={thumbnailSrc}
            type={isGroup ? 'Media' : 'Avatar'}
          />
        }
        title={workspace.creatorName ?? ''}
        trailing={
          isUser ? (
            <MenuTrailing label={youLabel} type='Badge' variant='Neutral' />
          ) : showGear ? (
            <span aria-hidden className='inline-flex size-800 shrink-0' />
          ) : undefined
        }
        value={workspaceKey(workspace)}
        onSelect={onRowSelect}
      />
      {showGear ? (
        <span className='absolute right-[var(--size-200)] top-[50%] [transform:translateY(-50%)]'>
          {isExternalSettingsLink ? (
            <IconButton
              ariaLabel={settingsLabel}
              as='a'
              href={settingsHref}
              icon='icon-regular-gear'
              size='Small'
              variant='Utility'
              onClick={onGearClick}
            />
          ) : (
            <IconButton
              ariaLabel={settingsLabel}
              asChild
              icon='icon-regular-gear'
              size='Small'
              variant='Utility'
              onClick={onGearClick}>
              <Link href={settingsHref} />
            </IconButton>
          )}
        </span>
      ) : null}
    </div>
  );
};

type TWorkplaceSelectorMenuProps = {
  workspaces: TWorkspace[];
  currentWorkspace: TWorkspace;
  sortBy: TSorts;
  isSortMenuOpen: boolean;
  searchText: string;
  sortPopoverClassName?: string;
  menuCardRef: React.Ref<HTMLDivElement>;
  sortButtonRef: React.Ref<HTMLButtonElement>;
  sortContentRef: React.Ref<HTMLDivElement>;
  onSearchChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onSearchKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onSortOpenChange: (open: boolean) => void;
  onSortSelect: (sort: TSorts) => void;
  onCreate: () => void;
  onClose: () => void;
  onSelect: (workspace: TWorkspace) => void;
};

const WorkplaceSelectorMenu = ({
  workspaces,
  currentWorkspace,
  sortBy,
  isSortMenuOpen,
  searchText,
  sortPopoverClassName,
  menuCardRef,
  sortButtonRef,
  sortContentRef,
  onSearchChange,
  onSearchKeyDown,
  onSortOpenChange,
  onSortSelect,
  onCreate,
  onClose,
  onSelect,
}: TWorkplaceSelectorMenuProps) => {
  const { translate } = useTranslation();
  const { Dashboard } = useProductUrls();
  const selectedCreatorRef = useRef<HTMLDivElement>(null);

  const user = workspaces.find((workspace) => workspace.creatorType === CreatorType.User);
  const groups = workspaces.filter((workspace) => workspace.creatorType === CreatorType.Group);
  const creators = [user, ...groups].filter(
    (workspace): workspace is TWorkspace => workspace != null,
  );
  const visibleCreators = creators.filter((workspace) =>
    workspaceMatchesSearch(workspace, searchText),
  );
  const showSearch = creators.length >= CREATORS_BEFORE_SEARCH;
  const noResults = searchText !== '' && visibleCreators.length === 0;
  const selectedIsVisible = visibleCreators.some(
    (workspace) =>
      workspace.creatorType === currentWorkspace.creatorType &&
      workspace.creatorId === currentWorkspace.creatorId,
  );
  const firstVisible = visibleCreators[0];
  const fallbackTabStopKey =
    selectedIsVisible || firstVisible === undefined ? undefined : workspaceKey(firstVisible);

  useLayoutEffect(() => {
    const selected = selectedCreatorRef.current;
    if (typeof selected?.scrollIntoView === 'function') {
      selected.scrollIntoView({ block: 'nearest' });
    }
  }, []);

  const onSortOpenAutoFocus = useCallback((event: Event) => {
    // Checked rows are menuitemcheckbox, which the popover's default focus skips.
    event.preventDefault();
    const content = event.currentTarget;
    if (!(content instanceof HTMLElement)) {
      return;
    }
    content.querySelector<HTMLElement>('[role="menuitemcheckbox"][aria-checked="true"]')?.focus();
  }, []);

  return (
    <div ref={menuCardRef} className={MENU_WIDTH_CLASS}>
      <Menu
        className={clsx('flex width-full min-height-0 flex-col clip', MENU_MAX_HEIGHT_CLASS)}
        size='Medium'>
        {showSearch ? (
          <div className='flex shrink-0 items-center gap-small padding-bottom-small'>
            <div className='grow-1 min-width-0'>
              <SearchInput
                aria-label={translate('Label.Search')}
                placeholder={translate('Label.Search')}
                size='Small'
                value={searchText}
                onChange={onSearchChange}
                onKeyDown={onSearchKeyDown}
              />
            </div>
            <Popover open={isSortMenuOpen} onOpenChange={onSortOpenChange}>
              <PopoverTrigger asChild>
                <IconButton
                  ref={sortButtonRef}
                  ariaLabel={translate('Label.SortBy')}
                  icon='icon-regular-two-arrows-down-and-up'
                  size='Small'
                  variant='Utility'
                />
              </PopoverTrigger>
              <PopoverContent
                align='start'
                aria-label={translate('Label.SortGroupsBy')}
                className={clsx('outline-none', sortPopoverClassName)}
                alignOffset={-SORT_MENU_EDGE_OFFSET}
                collisionPadding={8}
                side='right'
                sideOffset={SORT_MENU_SIDE_OFFSET}
                onOpenAutoFocus={onSortOpenAutoFocus}>
                <div ref={sortContentRef}>
                  <FoundationSortMenu sortBy={sortBy} onSortUpdate={onSortSelect} />
                </div>
              </PopoverContent>
            </Popover>
          </div>
        ) : null}
        <div className={clsx(LIST_SCROLLBAR_CLASS, 'scroll-y min-height-0 grow-1')}>
          {visibleCreators.map((workspace) => (
            <WorkspaceMenuRow
              key={workspaceKey(workspace)}
              currentWorkspace={currentWorkspace}
              rowRef={selectedCreatorRef}
              isFallbackTabStop={fallbackTabStopKey === workspaceKey(workspace)}
              settingsHref={Dashboard.groupProfile}
              settingsLabel={translate('Label.Settings')}
              workspace={workspace}
              youLabel={translate('Label.You')}
              onClose={onClose}
              onSelect={onSelect}
            />
          ))}
          {noResults ? (
            <div className='padding-small text-body-small content-muted'>
              <span>{translate('Label.NoResultsFoundTryAgain')}</span>
            </div>
          ) : null}
        </div>
        <div className='shrink-0 padding-top-small'>
          <Button className='width-full' size='Small' variant='Standard' onClick={onCreate}>
            {translate('Action.CreateAGroup')}
          </Button>
        </div>
      </Menu>
    </div>
  );
};

export default WorkplaceSelectorMenu;
