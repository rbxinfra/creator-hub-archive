/* oxlint-disable react/forbid-elements -- Foundation Button adds its own chrome. These rows match the preset menu trigger and cannot be Foundation Buttons. */
import type { FC, ReactNode } from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Divider } from '@rbx/foundation-ui';

/*
 * Forked from `@rbx/date-range-picker`'s `DatePresetPopoverControl`. The server
 * logs control used to keep its own copy for the same reason.
 *
 * The custom view uses the legacy `@rbx/ui` (MUI) DateTimePicker, whose calendar
 * opens in its own Popper portal at `document.body` — outside this popover's
 * content. A Foundation popover treats those clicks as outside and collapses.
 * `isInsideMuiPickerPortal` keeps calendar interactions inside the popover.
 */

const INTERACTABLE =
  'relative clip group/interactable focus-visible:outline-focus disabled:outline-none';

const VIEWPORT_EDGE_GAP_PX = 8;
const POPOVER_Z_INDEX = 1050;

// MUI's date picker mounts its calendar/clock in a portal at document.body using one
// of these root classes. Interactions there are logically "inside" our popover.
const MUI_PICKER_PORTAL_SELECTOR = '.MuiPickersPopper-root, .MuiPopover-root, .MuiDialog-root';

const isInsideMuiPickerPortal = (target: Node): boolean => {
  return target instanceof Element && !!target.closest(MUI_PICKER_PORTAL_SELECTOR);
};

const isMuiPickerPortalOpen = (): boolean => {
  return typeof document !== 'undefined' && !!document.querySelector(MUI_PICKER_PORTAL_SELECTOR);
};

const FoundationStateLayer = () => (
  <div
    role='presentation'
    className='absolute inset-[0] transition-colors group-hover/interactable:bg-[var(--color-state-hover)] group-active/interactable:bg-[var(--color-state-press)] group-disabled/interactable:bg-none'
  />
);

const MENU_SHADOW = [
  'var(--size-0) var(--size-50) var(--size-100) -0.5px var(--alpha-color-shadow-subtle)',
  'var(--size-0) var(--size-250) var(--size-500) -0.75px var(--alpha-color-shadow-subtle)',
  'var(--size-0) var(--size-400) var(--size-800) -1px var(--alpha-color-shadow-subtle)',
  'var(--size-0) var(--size-1200) var(--size-1400) -1.5px var(--alpha-color-shadow-subtle)',
].join(', ');

/** A selectable preset row rendered in the popover menu. */
export type TTimeRangePresetOption = {
  /** Stable identity for the React key. */
  key: string;
  /** Localized, user-facing label. */
  label: string;
  /** Whether this preset is the active selection (renders a check). */
  selected: boolean;
  /** Invoked when the row is chosen; the popover closes afterwards. */
  onSelect: () => void;
};

/** Helpers handed to `renderPicker` so the custom date view can control the popover. */
export type TTimeRangePopoverPickerHelpers = {
  /** Apply finished — close the whole popover. */
  closePopover: () => void;
  /** Cancel the picker — return to the preset list. */
  backToPresets: () => void;
};

type TimeRangePopoverProps = {
  /** Label rendered above the trigger and used as its accessible name. */
  label: string;
  /** Current value text shown inside the trigger button. */
  triggerLabel: string;
  /** Preset rows shown at the top of the menu. */
  presets: readonly TTimeRangePresetOption[];
  /**
   * When provided, a "custom" row is appended below the presets that opens the
   * date picker view returned by {@link renderPicker}. Omit to hide the row.
   */
  customLabel?: string;
  /** Whether the custom row is the active selection (renders a check). */
  customSelected?: boolean;
  /** Extra classes applied to the outer wrapper (width, gutter margins, etc.). */
  className?: string;
  /** Renders the legacy `@rbx/ui` `DateTimePicker`s for the custom date view. */
  renderPicker: (helpers: TTimeRangePopoverPickerHelpers) => ReactNode;
};

/**
 * Preset-driven time range popover. Owns the trigger button, the portalled menu
 * of presets plus an optional custom row, and the swap to date-time pickers.
 * Date-model wiring lives in `TimeRangePicker`.
 */
const TimeRangePopover: FC<TimeRangePopoverProps> = ({
  label,
  triggerLabel,
  presets,
  customLabel,
  customSelected = false,
  className,
  renderPicker,
}) => {
  const [open, setOpen] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const [contentPosition, setContentPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 0,
  });

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) {
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    setContentPosition({
      top: rect.bottom,
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(0, window.innerHeight - rect.bottom - VIEWPORT_EDGE_GAP_PX),
    });
  }, []);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setShowPicker(false);
  }, []);

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (isOpen) {
        updatePosition();
        setOpen(true);
        return;
      }
      closeMenu();
    },
    [closeMenu, updatePosition],
  );

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) {
        return;
      }
      const target = event.target;
      if (triggerRef.current?.contains(target)) {
        return;
      }
      if (contentRef.current?.contains(target)) {
        return;
      }
      // The MUI calendar renders in a sibling portal at document.body; treat
      // clicks there as inside so picking a date does not dismiss the popover.
      if (isInsideMuiPickerPortal(target)) {
        return;
      }
      handleOpenChange(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open, handleOpenChange]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // Let MUI's calendar handle Escape (close the calendar) before we act on
        // the popover itself.
        if (isMuiPickerPortalOpen()) {
          return;
        }
        event.stopPropagation();
        if (showPicker) {
          setShowPicker(false);
        } else {
          handleOpenChange(false);
          triggerRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [open, showPicker, handleOpenChange]);

  const handlePresetSelect = useCallback(
    (onSelect: () => void) => {
      onSelect();
      handleOpenChange(false);
    },
    [handleOpenChange],
  );

  const pickerHelpers: TTimeRangePopoverPickerHelpers = {
    closePopover: closeMenu,
    backToPresets: () => setShowPicker(false),
  };

  return (
    <div className={`flex flex-col gap-small ${className ?? ''}`}>
      <span id={labelId} className='text-title-medium content-emphasis'>
        {label}
      </span>
      <button
        type='button'
        ref={triggerRef}
        aria-labelledby={labelId}
        aria-haspopup='listbox'
        aria-expanded={open ? 'true' : 'false'}
        onClick={() => handleOpenChange(!open)}
        // oxlint-disable-next-line better-tailwindcss/no-unknown-classes -- supplied by @rbx/foundation-ui internal/Common.css but not exported by Foundation Tailwind
        className={`${INTERACTABLE} flex items-center justify-between gap-x-small width-full bg-none stroke-standard cursor-pointer radius-medium height-1000 padding-x-medium text-body-medium stroke-contrast-alpha content-default`}>
        <FoundationStateLayer />
        <div className='grow-1 text-truncate-split text-align-x-left'>
          <span>{triggerLabel}</span>
        </div>
        <span
          aria-hidden='true'
          className='size-500 icon content-default icon-regular-chevron-large-down'
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={contentRef}
            className='padding-y-small'
            style={{
              position: 'fixed',
              zIndex: POPOVER_Z_INDEX,
              top: contentPosition.top,
              left: contentPosition.left,
              maxHeight: contentPosition.maxHeight > 0 ? contentPosition.maxHeight : undefined,
            }}>
            {showPicker ? (
              <div className='bg-surface-200 radius-large clip' style={{ boxShadow: MENU_SHADOW }}>
                {renderPicker(pickerHelpers)}
              </div>
            ) : (
              <div
                className='bg-surface-100 stroke-standard stroke-default radius-large [overflow:auto]'
                style={{
                  boxShadow: MENU_SHADOW,
                  minWidth: contentPosition.width ? `${contentPosition.width}px` : undefined,
                  width: 'max-content',
                  maxHeight:
                    contentPosition.maxHeight > 0
                      ? contentPosition.maxHeight - VIEWPORT_EDGE_GAP_PX
                      : undefined,
                }}>
                <div className='padding-small'>
                  {presets.map((preset) => (
                    <button
                      key={preset.key}
                      type='button'
                      onClick={() => handlePresetSelect(preset.onSelect)}
                      className={`${INTERACTABLE} flex items-center width-full padding-x-medium padding-y-small radius-medium text-body-medium cursor-pointer stroke-none bg-none text-align-x-left gap-x-medium`}>
                      <FoundationStateLayer />
                      <span className='grow-1 text-no-wrap text-truncate-split content-emphasis'>
                        {preset.label}
                      </span>
                      {preset.selected && (
                        <span
                          role='presentation'
                          className='grow-0 shrink-0 basis-auto icon icon-filled-check size-[var(--icon-size-medium)]'
                        />
                      )}
                    </button>
                  ))}
                  {customLabel !== undefined && (
                    <>
                      <Divider className='margin-y-small' />
                      <button
                        type='button'
                        onClick={() => setShowPicker(true)}
                        className={`${INTERACTABLE} flex items-center width-full padding-x-medium padding-y-small radius-medium text-body-medium cursor-pointer stroke-none bg-none text-align-x-left gap-x-medium`}>
                        <FoundationStateLayer />
                        <span className='grow-1 text-no-wrap text-truncate-split content-emphasis'>
                          {customLabel}
                        </span>
                        {customSelected && (
                          <span
                            role='presentation'
                            className='grow-0 shrink-0 basis-auto icon icon-filled-check size-[var(--icon-size-medium)]'
                          />
                        )}
                        <span
                          aria-hidden='true'
                          className='size-400 icon content-muted icon-regular-chevron-large-right'
                        />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
};

export default TimeRangePopover;
