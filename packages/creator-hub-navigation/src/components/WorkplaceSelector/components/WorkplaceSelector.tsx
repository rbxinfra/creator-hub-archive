import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, Popover, PopoverContent, PopoverTrigger, clsx } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  groupEntryClickEventModel,
  groupEntryImpressionEventModel,
  GroupEntrySource,
} from '../../../event/eventConstants';
import useNavigationConfigs from '../../../hooks/useNavigationConfigs';
import { COMPACT_TRANSITION_DURATION } from '../../../layout/constants';
import { useRailContext } from '../../../layout/providers/RailProvider';
import type { TSorts, TWorkspace } from '../../../providers/WorkspaceProvider/constants';
import WorkplaceItem from './WorkplaceItem';
import WorkplaceSelectorMenu from './WorkplaceSelectorMenu';

// 40px tall. 28px right clears the chevron.
const TRIGGER_CLASS =
  'group/interactable clip radius-medium relative flex height-[40px] min-height-[40px] max-height-[40px] items-center padding-y-none stroke-none bg-none content-inherit cursor-pointer text-align-x-left [transition:padding-left_200ms_var(--ease-standard-out)] focus-visible:[outline:2px_solid_var(--color-system-emphasis)] focus-visible:[outline-offset:-2px]';
const TRIGGER_FULL_CLASS = 'width-full padding-right-[28px]';
const TRIGGER_COLLAPSED_CLASS = 'padding-left-[var(--size-250)]';
// Same 56px box as a collapsed caption. The rail column centers it.
const TRIGGER_LABELED_COLLAPSE_CLASS =
  'width-full min-width-[0px] padding-left-[0px] padding-right-[0px] justify-center';
const LABELED_COLLAPSE_BOX_STYLE = {
  alignSelf: 'center',
  width: 'var(--size-1400)',
} as const;
const TRIGGER_EXPANDED_CLASS = 'padding-left-[var(--size-350)]';
// 12px from the right edge, vertically centered.
const CHEVRON_CLASS =
  'content-emphasis pointer-events-none absolute right-[12px] top-[50%] [transform:translateY(-50%)]';
// The temporary rail is an MUI modal at z-index 1200. Foundation portals stay at 1050.
const ABOVE_TEMPORARY_RAIL_CLASS = '[z-index:1300!important]';

type TWorkplaceSelectorProps = {
  collapsed: boolean;
  currentWorkspace: TWorkspace;
  workspaces: TWorkspace[];
  sortBy: TSorts;
  onWorkspaceSelect: (creator: TWorkspace) => void;
  onSortUpdate: (sort: TSorts) => void;
  onCreate: VoidFunction;
  onMenuOpenChange?: (open: boolean) => void;
};

const WorkplaceSelector: React.FunctionComponent<TWorkplaceSelectorProps> = ({
  currentWorkspace,
  workspaces,
  sortBy,
  collapsed,
  onCreate,
  onSortUpdate,
  onWorkspaceSelect,
  onMenuOpenChange,
}) => {
  const { translate } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const menuCardRef = useRef<HTMLDivElement>(null);
  const sortButtonRef = useRef<HTMLButtonElement>(null);
  const sortContentRef = useRef<HTMLDivElement>(null);
  const dismissTargetRef = useRef<EventTarget | null>(null);

  const { currentProduct, sendEvent } = useNavigationConfigs();
  const { drawerVariant, enableCollapsedLabels, isReady } = useRailContext();
  const [showChevron, setShowChevron] = useState(!collapsed);
  if (collapsed && showChevron) {
    setShowChevron(false);
  } else if (!collapsed && !showChevron && !isReady) {
    setShowChevron(true);
  }

  useEffect(() => {
    if (collapsed || showChevron) {
      return undefined;
    }
    const timeout = setTimeout(() => setShowChevron(true), COMPACT_TRANSITION_DURATION);
    return () => clearTimeout(timeout);
  }, [collapsed, showChevron]);

  const closeMenu = useCallback(() => {
    setSearchText('');
    setIsSortMenuOpen(false);
    setIsMenuOpen(false);
    onMenuOpenChange?.(false);
  }, [onMenuOpenChange]);

  // Report before the menu mounts: its focus move runs before any effect would.
  const onOpen = useCallback(() => {
    setIsMenuOpen(true);
    onMenuOpenChange?.(true);
    sendEvent(
      groupEntryImpressionEventModel({
        surfaceProduct: currentProduct,
        entrySource: GroupEntrySource.WorkplaceSelector,
      }),
    );
  }, [currentProduct, onMenuOpenChange, sendEvent]);

  useEffect(() => () => onMenuOpenChange?.(false), [onMenuOpenChange]);

  const onPopoverOpenChange = useCallback(
    (open: boolean) => {
      if (!open && isSortMenuOpen) {
        const target = dismissTargetRef.current;
        const focused = document.activeElement;
        const staysOpen = (node: EventTarget | null) =>
          node instanceof Node &&
          (sortContentRef.current?.contains(node) ?? menuCardRef.current?.contains(node));
        // Opening sort from the keyboard, or choosing a sort option, looks like leaving
        // this popover. A click outside both menus, including the trigger, closes the list.
        if (staysOpen(target) || staysOpen(focused)) {
          return;
        }
      }
      if (open) {
        onOpen();
      } else {
        closeMenu();
      }
    },
    [closeMenu, isSortMenuOpen, onOpen],
  );

  const stopEscapeFromClosingRail = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
    }
  }, []);

  const onCreateWrapper = useCallback(() => {
    closeMenu();
    // Emitted before navigation, which may be a full page assign that never returns here.
    sendEvent(
      groupEntryClickEventModel({
        surfaceProduct: currentProduct,
        entrySource: GroupEntrySource.WorkplaceSelector,
      }),
    );
    onCreate();
  }, [closeMenu, onCreate, currentProduct, sendEvent]);

  const onSortOpenChange = useCallback((open: boolean) => {
    setIsSortMenuOpen(open);
    if (!open) {
      sortButtonRef.current?.focus();
    }
  }, []);

  const closeSortMenu = useCallback(() => {
    setIsSortMenuOpen(false);
    sortButtonRef.current?.focus();
  }, []);

  const onSortSelect = useCallback(
    (sort: TSorts) => {
      onSortUpdate(sort);
      closeSortMenu();
    },
    [closeSortMenu, onSortUpdate],
  );

  useEffect(() => {
    const rememberDismissTarget = (event: PointerEvent) => {
      dismissTargetRef.current = event.target;
    };
    window.addEventListener('pointerdown', rememberDismissTarget, true);
    return () => window.removeEventListener('pointerdown', rememberDismissTarget, true);
  }, []);

  useEffect(() => {
    if (!isSortMenuOpen) {
      return undefined;
    }
    // Foundation PopoverContent does not expose onEscapeKeyDown. Radix dismisses
    // on the document during capture, so this window listener has to run first.
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      closeSortMenu();
    };
    window.addEventListener('keydown', onEscape, true);
    return () => window.removeEventListener('keydown', onEscape, true);
  }, [closeSortMenu, isSortMenuOpen]);

  const onWorkspaceSelectWrapper = useCallback(
    (workspace: TWorkspace) => {
      closeMenu();
      onWorkspaceSelect(workspace);
    },
    [closeMenu, onWorkspaceSelect],
  );

  const onSearchChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchText(event.target.value);
  }, []);

  const onSearchKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') {
      event.stopPropagation();
    }
  }, []);

  const onOpenAutoFocus = useCallback((event: Event) => {
    // Search, the gear, and create are tab stops ahead of the roving menu items.
    // Put focus on the selected workspace so those controls do not take the ring on open.
    event.preventDefault();
    menuCardRef.current
      ?.querySelector<HTMLElement>('[role="menuitemcheckbox"][aria-checked="true"]')
      ?.focus();
  }, []);

  const menu = (
    <WorkplaceSelectorMenu
      currentWorkspace={currentWorkspace}
      isSortMenuOpen={isSortMenuOpen}
      menuCardRef={menuCardRef}
      searchText={searchText}
      sortButtonRef={sortButtonRef}
      sortContentRef={sortContentRef}
      sortBy={sortBy}
      sortPopoverClassName={drawerVariant === 'temporary' ? ABOVE_TEMPORARY_RAIL_CLASS : undefined}
      workspaces={workspaces}
      onClose={closeMenu}
      onCreate={onCreateWrapper}
      onSearchChange={onSearchChange}
      onSearchKeyDown={onSearchKeyDown}
      onSelect={onWorkspaceSelectWrapper}
      onSortOpenChange={onSortOpenChange}
      onSortSelect={onSortSelect}
    />
  );

  const labeledCollapse = collapsed && enableCollapsedLabels;

  return (
    <div
      className={labeledCollapse ? undefined : 'width-full'}
      style={labeledCollapse ? LABELED_COLLAPSE_BOX_STYLE : undefined}>
      <Popover open={isMenuOpen} onOpenChange={onPopoverOpenChange}>
        <PopoverTrigger
          className={clsx(
            TRIGGER_CLASS,
            labeledCollapse ? TRIGGER_LABELED_COLLAPSE_CLASS : TRIGGER_FULL_CLASS,
            collapsed && !labeledCollapse && TRIGGER_COLLAPSED_CLASS,
            !collapsed && TRIGGER_EXPANDED_CLASS,
          )}>
          <span
            aria-hidden
            className='pointer-events-none absolute inset-[0] transition-colors group-hover/interactable:bg-[var(--color-state-hover)] group-active/interactable:bg-[var(--color-state-press)]'
          />
          <WorkplaceItem
            centerIcon={collapsed && enableCollapsedLabels}
            collapsed={collapsed}
            variant='smallLabel2'
            workspace={currentWorkspace}
          />
          {showChevron ? (
            <Icon
              aria-hidden
              className={CHEVRON_CLASS}
              name={isMenuOpen ? 'icon-filled-chevron-small-up' : 'icon-filled-chevron-small-down'}
              size='Small'
            />
          ) : null}
        </PopoverTrigger>
        <PopoverContent
          align='start'
          aria-label={currentWorkspace.creatorName ?? translate('Label.SortGroupsBy')}
          className={clsx(
            'outline-none',
            drawerVariant === 'temporary' && ABOVE_TEMPORARY_RAIL_CLASS,
          )}
          collisionPadding={8}
          side='bottom'
          sideOffset={4}
          onKeyDown={stopEscapeFromClosingRail}
          onOpenAutoFocus={onOpenAutoFocus}>
          {isMenuOpen ? menu : null}
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default WorkplaceSelector;
