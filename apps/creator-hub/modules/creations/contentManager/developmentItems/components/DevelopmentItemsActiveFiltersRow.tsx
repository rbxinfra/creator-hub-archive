import type { FunctionComponent } from 'react';
import { Button, Chip } from '@rbx/foundation-ui';

export type DevelopmentItemsActiveFilterChip = {
  id: string;
  label: string;
  onClear: () => void;
};

export type DevelopmentItemsActiveFiltersRowProps = {
  chips: readonly DevelopmentItemsActiveFilterChip[];
  clearFilterLabel: (filterLabel: string) => string;
  /** Pill chips are rounded with a filled clear icon; Box keeps the legacy look. */
  chipShape?: 'Box' | 'Pill';
  onReset: () => void;
  resetLabel: string;
};

const DevelopmentItemsActiveFiltersRow: FunctionComponent<
  DevelopmentItemsActiveFiltersRowProps
> = ({ chips, chipShape = 'Box', clearFilterLabel, onReset, resetLabel }) => {
  if (chips.length === 0) {
    return null;
  }
  const isPill = chipShape === 'Pill';

  return (
    <div className='flex items-center gap-small wrap width-full min-width-0'>
      {chips.map((chip) => (
        <Chip
          aria-label={clearFilterLabel(chip.label)}
          className={isPill ? 'max-width-full' : '!radius-small max-width-full'}
          isChecked={false}
          key={chip.id}
          onCheckedChange={chip.onClear}
          size={isPill ? 'Medium' : 'Small'}
          text={chip.label}
          trailingIconName={isPill ? 'icon-filled-circle-x' : 'icon-regular-x'}
          variant='Standard'
        />
      ))}
      <Button onClick={onReset} size={isPill ? 'XSmall' : 'Small'} variant='Utility'>
        {resetLabel}
      </Button>
    </div>
  );
};

export default DevelopmentItemsActiveFiltersRow;
