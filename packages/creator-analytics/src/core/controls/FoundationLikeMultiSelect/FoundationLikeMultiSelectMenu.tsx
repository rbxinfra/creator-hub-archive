import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import React, { useContext, useRef } from 'react';
import { Divider } from '@rbx/foundation-ui';
import {
  clsx,
  interactable,
  StateLayer,
  disabledOpacity,
  DropdownContext,
  MENU_RADIUS_CLASS_BY_SIZE,
  SECTION_PADDING_CLASS_BY_SIZE,
  MENU_PADDING_X_CLASS_BY_SIZE,
  MENU_ITEM_PADDING_Y_CLASS_BY_SIZE,
  MENU_ITEM_GAP_X_CLASS_BY_SIZE,
  MENU_ITEM_GAP_Y_CLASS_BY_SIZE,
  MENU_ITEM_RADIUS_CLASS_BY_SIZE,
  CHECK_ICON_SIZE_CLASS_BY_SIZE,
  CHECK_SLOT_HEIGHT_CLASS_BY_SIZE,
  CHECK_SLOT_WIDTH_CLASS_BY_SIZE,
  MENU_TEXT_CLASS_BY_SIZE,
  type TDropdownSize,
} from './FoundationLikeShared';

// Pointer selection can be followed by a synthetic click after the menu rerender.
// Keep the document-level guard alive just long enough to catch that paired click,
// then let later clicks through if the browser/test environment never emits one.
const MENU_ITEM_CLICK_GUARD_TIMEOUT_MS = 100;

let pendingMenuItemClickGuardCleanup: (() => void) | null = null;

const installMenuItemClickGuard = () => {
  if (typeof document === 'undefined') {
    return;
  }

  pendingMenuItemClickGuardCleanup?.();

  const controller = new AbortController();
  let timeoutId: number | null = null;
  const cleanup = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
    controller.abort();
    if (pendingMenuItemClickGuardCleanup === cleanup) {
      pendingMenuItemClickGuardCleanup = null;
    }
  };
  const handleClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    cleanup();
  };

  document.addEventListener('click', handleClick, {
    capture: true,
    once: true,
    signal: controller.signal,
  });
  timeoutId = window.setTimeout(cleanup, MENU_ITEM_CLICK_GUARD_TIMEOUT_MS);
  pendingMenuItemClickGuardCleanup = cleanup;
};

const TITLE_LINE_HEIGHT_CLASS = 'height-[1lh]';

const getCheckSlotClassName = (size: TDropdownSize, hasDescription: boolean) =>
  clsx(
    'flex items-center justify-center shrink-0',
    CHECK_SLOT_WIDTH_CLASS_BY_SIZE[size],
    hasDescription ? TITLE_LINE_HEIGHT_CLASS : CHECK_SLOT_HEIGHT_CLASS_BY_SIZE[size],
  );

export type TMenuProps = {
  children: ReactNode;
  className?: string;
  size?: TDropdownSize;
};

export const Menu = ({ children, className, size: sizeProp }: TMenuProps) => {
  const dropdownContext = useContext(DropdownContext);
  const size = sizeProp ?? dropdownContext?.size ?? 'Medium';

  const menuClassName = clsx(
    'bg-surface-200 stroke-standard stroke-default shadow-transient-high',
    MENU_RADIUS_CLASS_BY_SIZE[size],
    className,
  );

  return (
    <div
      id={dropdownContext?.contentId}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- WAI-ARIA custom portalled multi-select listbox
      role='listbox'
      aria-multiselectable='true'
      aria-labelledby={dropdownContext?.labelId}
      aria-label={dropdownContext?.ariaLabel}
      tabIndex={-1}
      onKeyDown={dropdownContext?.onContentKeyDown}
      className={clsx(menuClassName, 'outline-none clip-x')}
      style={{
        width: dropdownContext?.triggerWidth ? `${dropdownContext.triggerWidth}px` : undefined,
        maxHeight: dropdownContext?.menuMaxHeight,
        overflowY: dropdownContext?.menuMaxHeight ? 'auto' : undefined,
      }}>
      {children}
    </div>
  );
};

export type TMenuSectionProps = {
  children: ReactNode;
  className?: string;
};

export const MenuSection = ({ children, className }: TMenuSectionProps) => {
  const dropdownContext = useContext(DropdownContext);
  const size = dropdownContext?.size ?? 'Medium';
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- WAI-ARIA listbox group container
    <div role='group' className={clsx(SECTION_PADDING_CLASS_BY_SIZE[size], className)}>
      {children}
    </div>
  );
};

export type TMenuSeparatorProps = {
  className?: string;
};

export const MenuSeparator = ({ className }: TMenuSeparatorProps) => (
  <Divider className={className} />
);

export type TMenuLabelProps = {
  title: string;
  description?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  disabled?: boolean;
  className?: string;
};

export type TMenuItemProps = {
  value: string;
  leading?: ReactNode;
  disabled?: boolean;
  title: string;
  description?: string;
  trailing?: ReactNode;
  className?: string;
  onSelect?: () => void;
};

export const MenuItem = ({
  value,
  leading,
  title,
  description,
  trailing,
  disabled,
  className,
  onSelect,
}: TMenuItemProps) => {
  const dropdownContext = useContext(DropdownContext);
  const size = dropdownContext?.size ?? 'Medium';
  const isSelected = dropdownContext?.selectedValues?.includes(value);
  const showCheckColumn = (dropdownContext?.selectedValues?.length ?? 0) > 0;
  const handledByPointerRef = useRef(false);

  const selectItem = () => {
    dropdownContext?.onItemSelect?.(value);
    onSelect?.();
  };

  const itemClassName = clsx(
    interactable,
    '[outline-offset:0] flex content-default text-truncate-split focus-visible:hover:outline-none cursor-pointer stroke-none bg-none text-align-x-left width-full',
    description ? 'items-start' : 'items-center',
    MENU_TEXT_CLASS_BY_SIZE[size],
    showCheckColumn ? 'padding-left-none' : MENU_PADDING_X_CLASS_BY_SIZE[size],
    showCheckColumn && (size === 'Large' ? 'padding-right-large' : 'padding-right-medium'),
    MENU_ITEM_PADDING_Y_CLASS_BY_SIZE[size],
    MENU_ITEM_RADIUS_CLASS_BY_SIZE[size],
    disabled && disabledOpacity,
    disabled && 'pointer-events-none',
    className,
  );

  const handlePointerDown = disabled
    ? undefined
    : (event: ReactPointerEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        handledByPointerRef.current = true;
        installMenuItemClickGuard();
        selectItem();
      };

  const handleClick = disabled
    ? undefined
    : (event: ReactMouseEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        // jsdom tests often fire click without pointerdown; real pointers select above.
        if (!handledByPointerRef.current) {
          selectItem();
        }
        handledByPointerRef.current = false;
      };

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- keyboard handled by parent listbox onKeyDown
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- WAI-ARIA custom listbox option
      role='option'
      aria-selected={isSelected}
      aria-disabled={disabled}
      data-value={value}
      data-label={title}
      tabIndex={disabled ? -1 : 0}
      className={itemClassName}
      onPointerDown={handlePointerDown}
      onClick={handleClick}>
      {!disabled && <StateLayer />}
      {showCheckColumn && (
        <span
          aria-hidden
          data-testid='multiselect-item-check'
          className={getCheckSlotClassName(size, Boolean(description))}>
          {isSelected && (
            <span
              role='presentation'
              className={clsx('icon icon-regular-check', CHECK_ICON_SIZE_CLASS_BY_SIZE[size])}
            />
          )}
        </span>
      )}
      <div
        className={clsx(
          'flex grow-1 min-width-0',
          description ? 'items-start' : 'items-center',
          MENU_ITEM_GAP_X_CLASS_BY_SIZE[size],
        )}>
        {leading != null ? <span className='[display:contents]'>{leading}</span> : null}
        <div
          className={clsx(
            'grow-1 text-truncate-split flex flex-col',
            MENU_ITEM_GAP_Y_CLASS_BY_SIZE[size],
          )}>
          <span className='text-no-wrap text-truncate-split content-emphasis'>{title}</span>
          {description && <div className='content-muted'>{description}</div>}
        </div>
        {trailing != null ? <span className='[display:contents]'>{trailing}</span> : null}
      </div>
    </div>
  );
};
