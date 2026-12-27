import type { ComponentProps, FC, ReactNode } from 'react';
import { useCallback, useId, useState } from 'react';
import {
  Button,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetRoot,
  SheetTitle,
  SheetTrigger,
} from '@rbx/foundation-ui';
import type { FormattedText } from '@modules/analytics-translations/types';

const FirstActionAutofocusPriority = '10';

type OutsideDismissEvent = {
  readonly preventDefault: () => void;
  readonly target: EventTarget | null;
};

export type TriggerSheetAction = {
  readonly label: FormattedText;
  readonly variant: ComponentProps<typeof Button>['variant'];
  /**
   * Called when the footer button is clicked. The sheet then closes unless
   * `closesSheet` is false, or this returns `false` (including from a promise).
   */
  readonly onClick?: () => void | boolean | Promise<void | boolean>;
  readonly closesSheet?: boolean;
};

export type TriggerSheetProps = {
  readonly buttonLabel: FormattedText;
  readonly closeLabel: FormattedText;
  readonly title: FormattedText;
  readonly isLoading?: boolean;
  readonly actions?: readonly TriggerSheetAction[];
  readonly buttonIcon?: ComponentProps<typeof Button>['icon'];
  readonly onOpenChange?: (open: boolean) => void;
  /**
   * Return true to keep the sheet open for an outside interaction (e.g. a
   * `ComboboxTypeahead` listbox portaled to `document.body`).
   */
  readonly shouldPreventOutsideDismiss?: (target: EventTarget | null) => boolean;
  /**
   * Return true to keep the sheet open when Escape is handled by an open child
   * popup. The key event still reaches that popup so it can dismiss itself.
   */
  readonly shouldPreventEscapeDismiss?: (target: EventTarget | null) => boolean;
  /**
   * Renders the body as a form. Enter from a field then runs the first action,
   * and the sheet opens with the first field focused rather than that action,
   * since a sheet you fill in should not start at its own submit button.
   */
  readonly isForm?: boolean;
  readonly children: ReactNode;
};

const FOCUSABLE_FIELD_SELECTOR =
  'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const TriggerSheet: FC<TriggerSheetProps> = ({
  buttonLabel,
  closeLabel,
  title,
  isLoading = false,
  actions,
  buttonIcon,
  onOpenChange,
  shouldPreventOutsideDismiss,
  shouldPreventEscapeDismiss,
  isForm = false,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const formId = useId();
  const hasActions = actions !== undefined && actions.length > 0;
  const submitAction = isForm && hasActions ? actions[0] : undefined;

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [onOpenChange],
  );

  const handleOutsideDismiss = useCallback(
    (event: OutsideDismissEvent) => {
      if (shouldPreventOutsideDismiss?.(event.target)) {
        event.preventDefault();
      }
    },
    [shouldPreventOutsideDismiss],
  );

  const handleEscapeDismiss = useCallback(
    (event: KeyboardEvent) => {
      if (shouldPreventEscapeDismiss?.(event.target)) {
        event.preventDefault();
      }
    },
    [shouldPreventEscapeDismiss],
  );

  const handleActionClick = useCallback(
    (onClick?: () => void | boolean | Promise<void | boolean>, closesSheet = true) => {
      const result = onClick?.();
      const closeIfAllowed = (value: void | boolean) => {
        if (closesSheet && value !== false) {
          handleOpenChange(false);
        }
      };
      if (result instanceof Promise) {
        void result.then(closeIfAllowed);
        return;
      }
      closeIfAllowed(result);
    },
    [handleOpenChange],
  );

  const handleFormSubmit = useCallback<NonNullable<ComponentProps<'form'>['onSubmit']>>(
    (event) => {
      event.preventDefault();
      handleActionClick(submitAction?.onClick, submitAction?.closesSheet);
    },
    [handleActionClick, submitAction],
  );

  // Foundation focuses the `data-autofocus-priority` action by default, which
  // for a form sheet drops the user at the submit button with the fields
  // behind them. Start at the first field instead.
  const handleOpenAutoFocus = useCallback(
    (event: Event) => {
      event.preventDefault();
      document
        .getElementById(formId)
        ?.querySelector<HTMLElement>(FOCUSABLE_FIELD_SELECTOR)
        ?.focus();
    },
    [formId],
  );

  return (
    <SheetRoot open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger>
        <Button
          variant='Standard'
          size='Medium'
          isDisabled={isLoading}
          isLoading={isLoading}
          icon={buttonIcon}>
          {buttonLabel}
        </Button>
      </SheetTrigger>
      <SheetContent
        largeScreenVariant='side'
        closeLabel={closeLabel}
        onOpenAutoFocus={isForm ? handleOpenAutoFocus : undefined}
        onEscapeKeyDown={shouldPreventEscapeDismiss ? handleEscapeDismiss : undefined}
        onPointerDownOutside={shouldPreventOutsideDismiss ? handleOutsideDismiss : undefined}
        onInteractOutside={shouldPreventOutsideDismiss ? handleOutsideDismiss : undefined}>
        <SheetTitle>{title}</SheetTitle>
        <SheetBody>
          {isForm ? (
            <form id={formId} onSubmit={handleFormSubmit}>
              {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- callers pass element children. The prop type is ReactNode, so the rule cannot prove that. */}
              {children}
              {/*
                A form only submits implicitly (Enter from a field) through a
                submit button it owns. The visible one sits in the sheet footer,
                outside the body, so stand in for it here. Hidden keeps it out
                of the tab order and the accessibility tree.
              */}
              {/* oxlint-disable-next-line react/forbid-elements -- a Foundation Button renders visible chrome; this shim must stay inert and invisible. */}
              <button type='submit' hidden aria-hidden='true' tabIndex={-1} />
            </form>
          ) : (
            children
          )}
        </SheetBody>
        {hasActions && (
          <SheetActions className='flex gap-x-small'>
            {actions.map(({ label, variant, onClick, closesSheet }, index) => (
              <Button
                key={label}
                className='grow-1 basis-0'
                variant={variant}
                size='Medium'
                onClick={() => handleActionClick(onClick, closesSheet)}
                data-autofocus-priority={
                  index === 0 && !isForm ? FirstActionAutofocusPriority : undefined
                }>
                {label}
              </Button>
            ))}
          </SheetActions>
        )}
      </SheetContent>
    </SheetRoot>
  );
};

export default TriggerSheet;
