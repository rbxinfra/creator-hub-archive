import type { FunctionComponent } from 'react';
import { Dropdown, Icon, Menu, MenuItem } from '@rbx/foundation-ui';

export type InventoryFilterOption = {
  label: string;
  value: string;
};

export type InventoryFilterDropdownProps = {
  ariaLabel: string;
  className?: string;
  onChange: (value: string) => void;
  options: readonly InventoryFilterOption[];
  value: string;
};

const InventoryFilterDropdown: FunctionComponent<InventoryFilterDropdownProps> = ({
  ariaLabel,
  className,
  onChange,
  options,
  value,
}) => (
  <Dropdown
    ariaLabel={ariaLabel}
    className={className}
    onValueChange={onChange}
    placeholder={ariaLabel}
    size='Medium'
    value={value}>
    <Menu size='Medium'>
      {options.map((option) => (
        <MenuItem
          key={option.value}
          title={option.label}
          trailing={
            option.value === value ? <Icon name='icon-filled-check' size='Medium' /> : undefined
          }
          value={option.value}
        />
      ))}
    </Menu>
  </Dropdown>
);

export default InventoryFilterDropdown;
