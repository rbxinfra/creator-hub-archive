import { useState } from 'react';
import { Chip, Menu, MenuItem, Popover, PopoverContent, PopoverTrigger } from '@rbx/foundation-ui';

export type RoadmapFilterOption = {
  /** Stable identifier used as the value — kept untranslated so it can drive filtering later. */
  value: string;
  /** Translated, user-facing label. */
  label: string;
};

type RoadmapFilterDropdownProps = {
  options: RoadmapFilterOption[];
  /** Selected value — display only for now; selecting does not filter the timeline yet. */
  value: string;
  onSelect: (value: string) => void;
};

/** Filter dropdown mirroring the changelog filter: a Chip trigger toggling a custom menu of options. */
function RoadmapFilterDropdown({ options, value, onSelect }: RoadmapFilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);

  const selectedLabel =
    options.find((option) => option.value === value)?.label ?? options[0]?.label;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Chip
          variant='Standard'
          size='Medium'
          text={selectedLabel}
          isChecked={isOpen}
          onCheckedChange={setIsOpen}
          trailingIconName='icon-filled-chevron-large-down'
        />
      </PopoverTrigger>
      <PopoverContent side='bottom' align='start' ariaLabel={selectedLabel}>
        <Menu size='XSmall' className='[min-width:118px] [width:max-content]'>
          {options.map((option) => {
            const isActive = option.value === value;
            return (
              <MenuItem
                key={option.value}
                value={option.value}
                title={option.label}
                isChecked={isActive}
                onSelect={() => {
                  onSelect(option.value);
                  setIsOpen(false);
                }}
              />
            );
          })}
        </Menu>
      </PopoverContent>
    </Popover>
  );
}

export default RoadmapFilterDropdown;
