import type { FunctionComponent } from 'react';
import { Dropdown, Icon, Menu, MenuItem, MenuSection } from '@rbx/foundation-ui';

export type InventoryFilterOption = {
  label: string;
  value: string;
};

export type InventoryFilterDropdownProps = {
  ariaLabel: string;
  className?: string;
  isDisabled?: boolean;
  menuClassName?: string;
  onChange: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  options: readonly InventoryFilterOption[];
  value: string;
};

const InventoryFilterDropdown: FunctionComponent<InventoryFilterDropdownProps> = ({
  ariaLabel,
  className,
  isDisabled = false,
  menuClassName,
  onChange,
  onOpenChange,
  options,
  value,
}) => (
  <Dropdown
    ariaLabel={ariaLabel}
    className={className}
    isDisabled={isDisabled}
    onOpenChange={onOpenChange}
    onValueChange={onChange}
    placeholder={ariaLabel}
    size='Medium'
    value={value}>
    <Menu className={menuClassName} size='Medium'>
      <MenuSection>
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
      </MenuSection>
    </Menu>
  </Dropdown>
);

export default InventoryFilterDropdown;
