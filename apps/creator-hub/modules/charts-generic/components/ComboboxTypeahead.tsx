import type { FC } from 'react';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import {
  clsx,
  TextInput,
  Icon,
  VisuallyHidden,
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@rbx/foundation-ui';
import type { TLabelTooltipConfig, TPopoverContentProps, TTextInputSize } from '@rbx/foundation-ui';

/** Marker for portaled listboxes so host Dialogs can ignore outside dismiss. */
export const COMBOBOX_TYPEAHEAD_LISTBOX_ATTR = 'data-combobox-typeahead-listbox';

type DismissEvent = {
  target: EventTarget | null;
  preventDefault: () => void;
};

/**
 * Foundation's public popover props omit the dismiss and sizing props it still
 * forwards to Radix. This is the set we actually pass; the assertion at the
 * call site matches the published component type.
 */
type PopoverContentPassThrough = TPopoverContentProps & {
  onFocusOutside: (event: DismissEvent) => void;
  onPointerDownOutside: (event: DismissEvent) => void;
  onInteractOutside: (event: DismissEvent) => void;
  [COMBOBOX_TYPEAHEAD_LISTBOX_ATTR]: '';
};

const preventPopoverFocusMove = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

/** True once the closed field has a selection, matching Foundation Menu's check column. */
const CheckColumnContext = createContext(false);

/** Leading spacer so a group caption lines up with option labels. */
export const ComboboxTypeaheadCheckSpacer = () => {
  const showCheckColumn = useContext(CheckColumnContext);
  // With nothing selected the option uses padding-x-medium instead of a check
  // slot, so the caption needs that same left inset to stay aligned.
  return (
    <span
      aria-hidden
      className={showCheckColumn ? 'width-700 shrink-0' : 'padding-left-medium shrink-0'}
    />
  );
};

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
  /**
   * `default` pads every side. `flushTop` keeps only the bottom padding so a
   * sticky group caption sits against the top of the list.
   */
  listboxInset?: 'default' | 'flushTop';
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
  listboxInset = 'default',
  onBlur,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [activeOptionId, setActiveOptionId] = useState<string | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const [listboxNode, setListboxNode] = useState<HTMLDivElement | null>(null);
  const setListboxElement = useCallback((node: HTMLDivElement | null) => {
    listboxRef.current = node;
    setListboxNode(node);
  }, []);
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

  useEffect(() => {
    if (!listboxRef.current) {
      if (!isOpen) {
        pendingOpenNavigationRef.current = null;
      }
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
  }, [activeIndex, isOpen, hasResults, searchText, listboxId, listboxNode]);

  const close = useCallback(() => {
    setIsOpen(false);
    setSearchText('');
    setActiveIndex(-1);
    onBlur?.();
  }, [onBlur]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    // A sibling combobox calls `preventDefault()` on pointerdown, which stops
    // the popover's outside-dismiss from seeing the event. Close from here so
    // the two panels cannot stay open together.
    const handler = (event: PointerEvent) => {
      const { target } = event;
      if (!(target instanceof Node) || !containerRef.current) {
        return;
      }
      // The panel's padding and border live on the popover, outside the inner
      // listbox, so a press there still belongs to this combobox.
      if (containerRef.current.contains(target) || isComboboxTypeaheadListboxTarget(target)) {
        return;
      }
      close();
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [isOpen, close]);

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

  const listboxSurfaceClassName =
    'bg-surface-200 stroke-standard stroke-default shadow-transient-high radius-large';
  const listboxClassName = clsx(
    listboxSurfaceClassName,
    // Modal Dialogs set `pointer-events: none` on `body`. The portaled popover
    // is a body child, so it has to opt back in or option clicks fall through.
    'pointer-events-auto [overflow-x:hidden] [overflow-y:auto] [scrollbar-width:none]',
    'width-[var(--radix-popover-trigger-width)] max-height-[var(--radix-popover-content-available-height)]',
    listboxInset === 'flushTop' ? 'padding-bottom-small' : 'padding-small',
  );
  const showListbox = isOpen && hasResults && hasVisibleOptions;

  const preventDismissFromAnchor = useCallback((event: DismissEvent) => {
    if (event.target instanceof Node && containerRef.current?.contains(event.target)) {
      event.preventDefault();
    }
  }, []);

  const handlePopoverOpenChange = useCallback(
    (open: boolean) => {
      // Hiding the panel because the filter has no matches unmounts the content
      // while the field stays open. Only a real dismiss should clear the query.
      if (!open && showListbox) {
        close();
      }
    },
    [close, showListbox],
  );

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

  return (
    <CheckColumnContext.Provider value={selectedLabel !== ''}>
      <Popover open={showListbox} onOpenChange={handlePopoverOpenChange}>
        <PopoverAnchor asChild>
          <div
            ref={containerRef}
            className={className}
            onPointerDown={(e: React.PointerEvent<HTMLDivElement>) => {
              if (disabled || !containerRef.current) {
                return;
              }
              if (isComboboxTypeaheadListboxTarget(e.target)) {
                return;
              }

              const comboboxInput =
                containerRef.current.querySelector<HTMLInputElement>('input[role="combobox"]');
              if (!comboboxInput) {
                return;
              }
              // Option presses keep focus here, so a later click does not fire
              // onFocus. Open from the press itself when the list is closed.
              if (e.target === comboboxInput) {
                if (!isOpen) {
                  setIsOpen(true);
                  setSearchText('');
                  setActiveIndex(-1);
                }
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
                // Only open on a fresh focus. A modal Dialog (Radix FocusScope)
                // traps focus: when the user presses an option in the portaled
                // listbox, the browser fires `focusout` on the input with
                // `relatedTarget` pointing at the option (which lives outside the
                // dialog), and the trap snaps focus back here. Re-running the open
                // would drop the typeahead filter, reflow the list under the
                // cursor, and the deferred click would land on the listbox wrapper
                // instead of the option. Skip when already open so the active
                // filter survives that trap-induced re-focus.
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
          </div>
        </PopoverAnchor>
        {showListbox ? (
          <PopoverContent
            {...({
              side: 'bottom',
              align: 'start',
              ariaLabel: label ?? placeholder,
              // Keep focus in the combobox input. The default moves it into the
              // panel, which would drop the typeahead caret.
              onOpenAutoFocus: preventPopoverFocusMove,
              onCloseAutoFocus: preventPopoverFocusMove,
              // The input lives on the anchor, outside this content, so focus
              // there is not a dismiss. Pointer dismiss stays on for real
              // outside clicks; the anchor itself is handled below because it
              // is not the popover trigger.
              onFocusOutside: preventPopoverFocusMove,
              onPointerDownOutside: preventDismissFromAnchor,
              onInteractOutside: preventDismissFromAnchor,
              role: 'presentation',
              className: listboxClassName,
              [COMBOBOX_TYPEAHEAD_LISTBOX_ATTR]: '',
              children: (
                <div
                  ref={setListboxElement}
                  id={listboxId}
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a custom popup listbox with arbitrary rendered children cannot use <select>; this is the standard WAI-ARIA listbox pattern.
                  role='listbox'>
                  {renderedOptions}
                </div>
              ),
            } satisfies PopoverContentPassThrough as TPopoverContentProps)}
          />
        ) : null}
      </Popover>
    </CheckColumnContext.Provider>
  );
};

export default ComboboxTypeahead;

const optionClassName = (disabled: boolean, showCheckColumn: boolean, hasDetail: boolean) =>
  clsx(
    'flex text-body-medium radius-medium min-height-1000',
    hasDetail ? 'items-start padding-y-small' : 'items-center',
    showCheckColumn ? 'padding-left-none padding-right-medium' : 'padding-x-medium',
    disabled
      ? 'cursor-default content-muted'
      : 'cursor-pointer content-default hover:bg-shift-200 transition-colors',
  );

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
  /** Second line under the label, such as a metric window. The label stays one row. */
  detail?: string;
};

export const ComboboxTypeaheadOption: FC<ComboboxTypeaheadOptionProps> = ({
  label: optionLabel,
  isSelected,
  onClick,
  disabled = false,
  description,
  detail,
}) => {
  const descriptionId = useId();
  const hasDetail = Boolean(detail);
  const showCheckColumn = useContext(CheckColumnContext);
  return (
    <>
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a listbox option with rich content (label + check icon) cannot use a native <option>; this is the standard WAI-ARIA listbox option pattern paired with the role="listbox" container above.
        role='option'
        aria-selected={isSelected}
        aria-disabled={disabled || undefined}
        aria-describedby={description ? descriptionId : undefined}
        aria-label={detail ? `${optionLabel} ${detail}` : undefined}
        tabIndex={-1}
        className={optionClassName(disabled, showCheckColumn, hasDetail)}
        // A modal host pauses its focus trap while this popover is open,
        // so a press would leave focus on the option instead of the input.
        // Canceling pointerdown is not enough in Chrome and Firefox; the
        // focus move follows mousedown.
        onPointerDown={disabled ? undefined : preventPopoverFocusMove}
        onMouseDown={disabled ? undefined : preventPopoverFocusMove}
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
        {showCheckColumn && (
          <span
            aria-hidden
            className={clsx(
              'flex items-center justify-center shrink-0 width-700',
              hasDetail ? 'height-[1lh]' : 'height-500',
            )}>
            {isSelected && <Icon name='icon-regular-check' size='Medium' />}
          </span>
        )}
        <span className='flex flex-col min-width-0 grow-1'>
          <span className='text-wrap' title={optionLabel}>
            {optionLabel}
          </span>
          {detail ? (
            <span className='text-body-small content-muted text-truncate-split' title={detail}>
              {detail}
            </span>
          ) : null}
        </span>
      </div>
      {description ? <VisuallyHidden id={descriptionId}>{description}</VisuallyHidden> : null}
    </>
  );
};
