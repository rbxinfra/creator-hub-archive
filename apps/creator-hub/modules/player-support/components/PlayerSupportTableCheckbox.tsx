import { memo, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react';
import { Checkbox, clsx } from '@rbx/foundation-ui';
import type { CreatorTicketSummary } from '@modules/clients/creatorCommunication';
import {
  useHeaderSelection,
  useItemSelection,
  useSelectionActions,
} from '@modules/monetization-shared/table-selection/hooks';

const stopPropagation = (event: SyntheticEvent) => {
  event.stopPropagation();
};

interface CellHitAreaProps {
  className?: string;
  isDisabled: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Fills its table cell so clicks anywhere in the cell toggle the checkbox instead of opening the ticket. */
const CellHitArea = ({ className, isDisabled, onToggle, children }: CellHitAreaProps) => {
  const handleClick = (event: MouseEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    if (isDisabled || !(event.target instanceof Element)) {
      return;
    }
    // Clicks on the checkbox itself are already handled by onCheckedChange.
    const checkboxButton = event.target.closest('button');
    if (checkboxButton && event.currentTarget.contains(checkboxButton)) {
      return;
    }
    onToggle();
  };

  return (
    <span
      onClick={handleClick}
      onKeyDown={stopPropagation}
      role='presentation'
      className={clsx(
        'items-center padding-x-small flex',
        !isDisabled && 'cursor-pointer',
        className,
      )}>
      {children}
    </span>
  );
};

interface HeaderCheckboxProps {
  ariaLabel: string;
  isDisabled: boolean;
  label?: string;
  /** Tailwind classes that make the checkbox fill its table cell, which then toggles it on click. */
  cellHitAreaClassName?: string;
}

export const PlayerSupportTableHeaderCheckbox = memo(
  ({ ariaLabel, isDisabled, label, cellHitAreaClassName }: HeaderCheckboxProps) => {
    const { checked, indeterminate, disabled } = useHeaderSelection<string, CreatorTicketSummary>();
    const { toggleBulk } = useSelectionActions<string, CreatorTicketSummary>();
    const isSelectionDisabled = disabled || isDisabled;
    const accessibleProps = label ? { label } : { 'aria-label': ariaLabel };

    const checkbox = (
      <Checkbox
        {...accessibleProps}
        placement='Start'
        size='Small'
        isChecked={indeterminate ? 'indeterminate' : checked}
        isDisabled={isSelectionDisabled}
        onCheckedChange={(isChecked) => {
          if (!isSelectionDisabled) {
            toggleBulk(indeterminate ? false : Boolean(isChecked));
          }
        }}
      />
    );

    if (cellHitAreaClassName === undefined) {
      return checkbox;
    }
    return (
      <CellHitArea
        className={cellHitAreaClassName}
        isDisabled={isSelectionDisabled}
        onToggle={() => toggleBulk(indeterminate ? false : !checked)}>
        {checkbox}
      </CellHitArea>
    );
  },
);
PlayerSupportTableHeaderCheckbox.displayName = 'PlayerSupportTableHeaderCheckbox';

interface RowCheckboxProps {
  ticket: CreatorTicketSummary;
  ariaLabel: string;
  isDisabled: boolean;
  /** Tailwind classes that make the checkbox fill its table cell, which then toggles it on click. */
  cellHitAreaClassName?: string;
}

export const PlayerSupportTableRowCheckbox = memo(
  ({ ticket, ariaLabel, isDisabled, cellHitAreaClassName }: RowCheckboxProps) => {
    const { checked, disabled } = useItemSelection<string, CreatorTicketSummary>(ticket);
    const { toggleItem } = useSelectionActions<string, CreatorTicketSummary>();
    const isSelectionDisabled = disabled || isDisabled;

    const checkbox = (
      <Checkbox
        placement='Start'
        size='Small'
        aria-label={ariaLabel}
        isChecked={checked}
        isDisabled={isSelectionDisabled}
        onCheckedChange={(isChecked) => {
          if (!isSelectionDisabled) {
            toggleItem(ticket, Boolean(isChecked));
          }
        }}
      />
    );

    if (cellHitAreaClassName === undefined) {
      return (
        <span onClick={stopPropagation} onKeyDown={stopPropagation} role='presentation'>
          {checkbox}
        </span>
      );
    }
    return (
      <CellHitArea
        className={cellHitAreaClassName}
        isDisabled={isSelectionDisabled}
        onToggle={() => toggleItem(ticket, !checked)}>
        {checkbox}
      </CellHitArea>
    );
  },
);
PlayerSupportTableRowCheckbox.displayName = 'PlayerSupportTableRowCheckbox';
