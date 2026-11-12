import type { FC, ReactElement } from 'react';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TextInput, Icon, VisuallyHidden } from '@rbx/foundation-ui';
import type { TLabelTooltipConfig, TTextInputSize } from '@rbx/foundation-ui';

const VIEWPORT_BOTTOM_PADDING = 16;
const LISTBOX_GAP = 4;
const MIN_PREFERRED_LISTBOX_HEIGHT = 160;
/**
 * Matches Foundation's `.foundation-web-portal-zindex` (Dialog / Dropdown /
 * Autocomplete portals). Inline `zIndex: 1000` sits under that layer, so a
 * portaled listbox opened inside a Dialog would render underneath the modal.
 */
const FOUNDATION_PORTAL_Z_INDEX = 1050;

/** Marker for portaled listboxes so host Dialogs can ignore outside dismiss. */
export const COMBOBOX_TYPEAHEAD_LISTBOX_ATTR = 'data-combobox-typeahead-listbox';

export function isComboboxTypeaheadListboxTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element && target.closest(`[${COMBOBOX_TYPEAHEAD_LISTBOX_ATTR}]`) !== null
  );
}

export function isOpenComboboxTypeaheadTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.matches('[role="combobox"][data-combobox-typeahead-open="true"]')
  );
}

const dropdownPanelStyle: React.CSSProperties = {
  position: 'absolute',
  top: '100%',
  left: 0,
  right: 0,
  zIndex: 1000,
  overflowY: 'auto',
  overflowX: 'hidden',
  scrollbarWidth: 'none',
  border: '1px solid var(--color-stroke-default)',
  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
  marginTop: '4px',
  backgroundColor: 'var(--color-surface-100)',
};

type ComboboxTypeaheadRenderProps = {
  searchText: string;
  close: () => void;
};

export type ComboboxTypeaheadProps = {
  label?: string;
  /** Optional info-icon tooltip rendered beside the label by the underlying `TextInput`. */
  labelTooltip?: TLabelTooltipConfig;
  className?: string;
  placeholder: string;
  selectedLabel: string;
  hasResults: boolean;
  hasError?: boolean;
  error?: string;
  disabled?: boolean;
  isRequired?: boolean;
  size?: TTextInputSize;
  /**
   * When true, focus the underlying combobox `<input>` once after first
   * mount. Useful for surfaces (e.g. Explore mode) that auto-default
   * upstream state and want the user's caret to land on the next
   * required control.
   */
  autoFocus?: boolean;
  renderListboxInPortal?: boolean;
  onBlur?: () => void;
  children: (props: ComboboxTypeaheadRenderProps) => React.ReactNode;
};

const getOptions = (container: HTMLElement): HTMLElement[] =>
  Array.from(
    container.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])'),
  );

const ACTIVE_OPTION_CLASS = 'bg-shift-200';

const ComboboxTypeahead: FC<ComboboxTypeaheadProps> = ({
  label,
  labelTooltip,
  className,
  placeholder,
  selectedLabel,
  hasResults,
  hasError,
  error,
  disabled,
  isRequired,
  size = 'Medium',
  autoFocus,
  renderListboxInPortal = false,
  onBlur,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [activeOptionId, setActiveOptionId] = useState<string | undefined>(undefined);
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined);
  const [portalPanelStyle, setPortalPanelStyle] = useState<React.CSSProperties | undefined>(
    undefined,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const pendingOpenNavigationRef = useRef<'first' | 'last' | null>(null);
  // Stable id used to associate the combobox input with its listbox via
  // `aria-controls` (required by the WAI-ARIA combobox pattern).
  const listboxId = useId();
  // One-shot auto-focus. We snapshot the initial `autoFocus` value so a
  // later prop flip cannot re-grab focus from the user, and we run the
  // effect on every `disabled` transition so we can wait until the
  // underlying field is actually focusable (the typical caller renders
  // a disabled input while the dimension request is loading).
  const initialAutoFocusRef = useRef(autoFocus);
  const didAutoFocusRef = useRef(false);
  useEffect(() => {
    if (!initialAutoFocusRef.current || didAutoFocusRef.current) {
      return;
    }
    if (disabled || !containerRef.current) {
      return;
    }
    // Don't steal focus if the user already moved focus somewhere else
    // while the field was loading. `document.body` (the implicit
    // "nothing focused" state) and focus already inside this combobox
    // are both fine to override.
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active && active !== document.body && !containerRef.current.contains(active)) {
      didAutoFocusRef.current = true;
      return;
    }
    const input = containerRef.current.querySelector<HTMLInputElement>('input[role="combobox"]');
    if (!input || input.disabled) {
      return;
    }
    input.focus();
    didAutoFocusRef.current = true;
  }, [disabled]);

  const updatePanelGeometry = useCallback(() => {
    if (!containerRef.current) {
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    const availableBelow = Math.max(
      0,
      window.innerHeight - rect.bottom - VIEWPORT_BOTTOM_PADDING - LISTBOX_GAP,
    );
    const availableAbove = Math.max(0, rect.top - VIEWPORT_BOTTOM_PADDING - LISTBOX_GAP);
    const shouldOpenAbove =
      renderListboxInPortal &&
      availableBelow < MIN_PREFERRED_LISTBOX_HEIGHT &&
      availableAbove > availableBelow;
    const nextMaxHeight = shouldOpenAbove ? availableAbove : availableBelow;
    setMaxHeight(nextMaxHeight);
    if (renderListboxInPortal) {
      setPortalPanelStyle({
        position: 'fixed',
        top: shouldOpenAbove ? 'auto' : rect.bottom,
        bottom: shouldOpenAbove ? window.innerHeight - rect.top : 'auto',
        left: rect.left,
        right: 'auto',
        width: rect.width,
        maxHeight: nextMaxHeight,
        marginTop: shouldOpenAbove ? 0 : LISTBOX_GAP,
        marginBottom: shouldOpenAbove ? LISTBOX_GAP : 0,
        zIndex: FOUNDATION_PORTAL_Z_INDEX,
        // Modal Dialogs set `pointer-events: none` on `body`. Portaled listboxes
        // are body children, so they must opt back in or clicks fall through.
        pointerEvents: 'auto',
      });
    }
  }, [renderListboxInPortal]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    // Listen on `pointerdown` (not `mousedown`) so this dropdown closes when the
    // user activates a sibling combobox. A sibling's frame `onPointerDown` calls
    // `preventDefault()`, which suppresses the compatibility `mousedown` event —
    // a `mousedown` listener here would never fire and both dropdowns would stay
    // open and overlap. `pointerdown` still dispatches to this listener.
    const handler = (e: PointerEvent) => {
      if (
        e.target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        !listboxRef.current?.contains(e.target)
      ) {
        setIsOpen(false);
        setSearchText('');
        onBlur?.();
      }
    };
    document.addEventListener('pointerdown', handler);
    updatePanelGeometry();
    if (renderListboxInPortal) {
      window.addEventListener('resize', updatePanelGeometry);
      window.addEventListener('scroll', updatePanelGeometry, true);
    }
    return () => {
      document.removeEventListener('pointerdown', handler);
      if (renderListboxInPortal) {
        window.removeEventListener('resize', updatePanelGeometry);
        window.removeEventListener('scroll', updatePanelGeometry, true);
      }
    };
  }, [isOpen, onBlur, renderListboxInPortal, updatePanelGeometry]);

  useEffect(() => {
    if (!isOpen || !containerRef.current) {
      return;
    }
    updatePanelGeometry();
  }, [isOpen, updatePanelGeometry]);

  useEffect(() => {
    if (!listboxRef.current) {
      if (!isOpen) {
        pendingOpenNavigationRef.current = null;
      }
      setActiveOptionId(undefined);
      return;
    }
    const options = getOptions(listboxRef.current);
    const pendingOpenNavigation = pendingOpenNavigationRef.current;
    const nextActiveIndex =
      pendingOpenNavigation === 'first'
        ? 0
        : pendingOpenNavigation === 'last'
          ? options.length - 1
          : activeIndex;
    if (pendingOpenNavigation !== null) {
      pendingOpenNavigationRef.current = null;
      setActiveIndex(nextActiveIndex);
    }
    options.forEach((el, i) => {
      el.classList.toggle(ACTIVE_OPTION_CLASS, i === nextActiveIndex);
      // Options come from a caller render prop and carry no id of their own, so
      // mint one here: `aria-activedescendant` needs something to point at for
      // the highlight to be announced rather than only drawn.
      if (!el.id) {
        el.id = `${listboxId}-option-${i}`;
      }
    });
    const activeOption = nextActiveIndex >= 0 ? options[nextActiveIndex] : undefined;
    activeOption?.scrollIntoView?.({ block: 'nearest' });
    setActiveOptionId(activeOption?.id);
  }, [activeIndex, isOpen, hasResults, searchText, listboxId]);

  const close = useCallback(() => {
    setIsOpen(false);
    setSearchText('');
    setActiveIndex(-1);
    onBlur?.();
  }, [onBlur]);

  const renderedOptions = children({ searchText, close });
  const hasVisibleOptions = React.Children.count(renderedOptions) > 0;

  // Reset the keyboard-highlighted option when the query changes or when the
  // visible option set empties out. We derive this during render by comparing
  // against the previous values rather than mirroring it in an effect: the
  // store-previous-value pattern is React's recommended way to adjust state
  // from changing inputs and avoids the extra render pass (and stale highlight
  // frame) that a setState-in-effect would introduce.
  const [prevSearchText, setPrevSearchText] = useState(searchText);
  const [prevHasVisibleOptions, setPrevHasVisibleOptions] = useState(hasVisibleOptions);
  if (prevSearchText !== searchText || prevHasVisibleOptions !== hasVisibleOptions) {
    setPrevSearchText(searchText);
    setPrevHasVisibleOptions(hasVisibleOptions);
    if (prevSearchText !== searchText || !hasVisibleOptions) {
      setActiveIndex(-1);
    }
  }

  const listbox =
    isOpen && hasResults && hasVisibleOptions ? (
      <div
        ref={listboxRef}
        id={listboxId}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a custom popup listbox with arbitrary rendered children cannot use <select>; this is the standard WAI-ARIA listbox pattern.
        role='listbox'
        {...(renderListboxInPortal ? { [COMBOBOX_TYPEAHEAD_LISTBOX_ATTR]: '' } : {})}
        className={renderListboxInPortal ? 'radius-medium pointer-events-auto' : 'radius-medium'}
        style={{
          ...dropdownPanelStyle,
          ...(renderListboxInPortal ? portalPanelStyle : { maxHeight }),
        }}>
        {renderedOptions}
      </div>
    ) : null;

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        close();
        return;
      }

      if (e.key === 'Tab') {
        close();
        return;
      }

      if (!isOpen) {
        // Reopen a listbox the user dismissed without making them reach for the
        // mouse: focus alone won't reopen it, since focus never left the input.
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          pendingOpenNavigationRef.current = e.key === 'ArrowDown' ? 'first' : 'last';
          setIsOpen(true);
          setSearchText('');
          setActiveIndex(-1);
        }
        return;
      }

      if (e.key === 'Enter' && listboxRef.current) {
        // Swallow Enter while the listbox is visible so it commits the highlighted option
        // instead of implicitly submitting a form the combobox is nested in. If there is no
        // visible listbox, preserve normal form submission.
        e.preventDefault();
        if (activeIndex >= 0) {
          getOptions(listboxRef.current)[activeIndex]?.click();
        }
        return;
      }

      if (!listboxRef.current) {
        return;
      }
      const count = getOptions(listboxRef.current).length;
      if (count === 0) {
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev < count - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : count - 1));
      }
    },
    [close, isOpen, activeIndex],
  );

  const listboxContent: ReactElement | null =
    listbox &&
    (renderListboxInPortal && typeof document !== 'undefined'
      ? createPortal(listbox, document.body)
      : listbox);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ position: 'relative' }}
      onPointerDown={(e: React.PointerEvent<HTMLDivElement>) => {
        if (disabled || !containerRef.current) {
          return;
        }
        if (e.target instanceof Node && listboxRef.current?.contains(e.target)) {
          return;
        }

        const comboboxInput =
          containerRef.current.querySelector<HTMLInputElement>('input[role="combobox"]');
        if (!comboboxInput || e.target === comboboxInput) {
          return;
        }

        e.preventDefault();
        if (isOpen) {
          close();
          comboboxInput.blur();
          return;
        }

        setIsOpen(true);
        setSearchText('');
        setActiveIndex(-1);
        comboboxInput.focus();
      }}>
      <TextInput
        label={label}
        labelTooltip={labelTooltip}
        size={size}
        placeholder={placeholder}
        value={isOpen ? searchText : selectedLabel}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          setSearchText(e.target.value);
          if (!isOpen) {
            setIsOpen(true);
          }
        }}
        onFocus={() => {
          if (disabled) {
            return;
          }
          // Only open and clear on a fresh focus. A modal Dialog (Radix
          // FocusScope) traps focus: when the user presses an option in the
          // portaled listbox, the browser fires `focusout` on the input with
          // `relatedTarget` pointing at the option (which lives outside the
          // dialog), and the trap snaps focus back here. Re-running the
          // open+clear would drop the typeahead filter, reflow the list under
          // the cursor, and the deferred click would land on the listbox
          // wrapper instead of the option. Skip when already open so the
          // active filter survives that trap-induced re-focus.
          if (!isOpen) {
            setIsOpen(true);
            setSearchText('');
          }
        }}
        onKeyDown={handleKeyDown}
        trailingIconName='icon-regular-chevron-large-down'
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- TextInput renders a focusable <input>; role/aria-expanded establish the WAI-ARIA combobox pattern.
        role='combobox'
        aria-expanded={isOpen && hasResults && hasVisibleOptions}
        aria-controls={isOpen && hasResults && hasVisibleOptions ? listboxId : undefined}
        aria-activedescendant={
          isOpen && hasResults && hasVisibleOptions ? activeOptionId : undefined
        }
        data-combobox-typeahead-open={isOpen ? 'true' : undefined}
        tabIndex={0}
        autoComplete='off'
        hasError={hasError}
        error={error}
        isDisabled={disabled}
        isRequired={isRequired}
      />
      {listboxContent}
    </div>
  );
};

export default ComboboxTypeahead;

const OPTION_CLASS_NAME =
  'flex items-center justify-between padding-x-medium height-1000 cursor-pointer text-body-medium content-default radius-small hover:bg-shift-200 transition-colors';

export type ComboboxTypeaheadOptionProps = {
  label: string;
  isSelected: boolean;
  onClick: () => void;
  /**
   * When true, the option is shown greyed out and is not selectable: it stays a
   * `role="option"` marked `aria-disabled` (so it remains in the listbox's
   * accessibility tree) but drops its click/keydown handlers, and keyboard
   * navigation skips it (see `getOptions`, which excludes `aria-disabled`).
   */
  disabled?: boolean;
  /** Accessible description, e.g. why a disabled option cannot be chosen. */
  description?: string;
};

const DISABLED_OPTION_CLASS_NAME =
  'flex items-center justify-between padding-x-medium height-1000 cursor-default text-body-medium content-muted radius-small';

export const ComboboxTypeaheadOption: FC<ComboboxTypeaheadOptionProps> = ({
  label: optionLabel,
  isSelected,
  onClick,
  disabled = false,
  description,
}) => {
  const descriptionId = useId();
  return (
    <>
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a listbox option with rich content (label + check icon) cannot use a native <option>; this is the standard WAI-ARIA listbox option pattern paired with the role="listbox" container above.
        role='option'
        aria-selected={isSelected}
        aria-disabled={disabled || undefined}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={disabled ? DISABLED_OPTION_CLASS_NAME : OPTION_CLASS_NAME}
        onClick={disabled ? undefined : onClick}
        onKeyDown={
          disabled
            ? undefined
            : (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
        }>
        <span className='text-truncate-split'>{optionLabel}</span>
        {isSelected && <Icon name='icon-filled-check' size='Medium' />}
      </div>
      {description ? <VisuallyHidden id={descriptionId}>{description}</VisuallyHidden> : null}
    </>
  );
};
