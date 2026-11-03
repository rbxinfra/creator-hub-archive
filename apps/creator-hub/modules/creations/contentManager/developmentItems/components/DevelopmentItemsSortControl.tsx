import type { FunctionComponent } from 'react';
import InventoryFilterDropdown from './InventoryFilterDropdown';
import type { InventoryFilterOption } from './InventoryFilterDropdown';

export type DevelopmentItemsSortControlProps = {
  ariaLabel: string;
  isDisabled: boolean;
  onChange: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  options: readonly InventoryFilterOption[];
  value: string;
};

// Foundation's Dropdown trigger has no gap, so a trigger that hugs its value puts the chevron
// against the text. The cap fits every option on desktop; narrower toolbars truncate the value.
const TRIGGER_CLASS = '[&_.foundation-web-input]:gap-small min-width-0 [max-width:280px]';

/** Picks the date and direction to sort by. The list's date headers can flip the direction too. */
const DevelopmentItemsSortControl: FunctionComponent<DevelopmentItemsSortControlProps> = ({
  ariaLabel,
  isDisabled,
  onChange,
  onOpenChange,
  options,
  value,
}) => (
  <div className='flex items-center min-width-0'>
    <InventoryFilterDropdown
      ariaLabel={ariaLabel}
      className={TRIGGER_CLASS}
      isDisabled={isDisabled}
      menuClassName='!width-max'
      onChange={onChange}
      onOpenChange={onOpenChange}
      options={options}
      value={value}
    />
  </div>
);

export default DevelopmentItemsSortControl;
