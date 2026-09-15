import { useEffect, useRef, useState } from 'react';
import { Chip, Icon, Menu, MenuItem } from '@rbx/foundation-ui';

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
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const { target } = event;
      if (!(target instanceof Node)) {
        return;
      }
      if (wrapperRef.current && !wrapperRef.current.contains(target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [isOpen]);

  const selectedLabel =
    options.find((option) => option.value === value)?.label ?? options[0]?.label;

  return (
    <div className='relative flex items-center' ref={wrapperRef}>
      <Chip
        variant='Standard'
        size='Medium'
        text={selectedLabel}
        isChecked={isOpen}
        onCheckedChange={setIsOpen}
        trailingIconName='icon-filled-chevron-large-down'
      />
      {isOpen && (
        <Menu
          size='XSmall'
          className='absolute [left:0px] [top:28px] flex flex-col items-start gap-xsmall padding-xsmall [min-width:118px] [width:max-content] [z-index:1]'>
          {options.map((option) => {
            const isActive = option.value === value;
            return (
              <MenuItem
                key={option.value}
                value={option.value}
                title={option.label}
                trailing={
                  isActive ? (
                    <Icon
                      name='icon-filled-check-large'
                      size='XSmall'
                      className='content-default'
                    />
                  ) : undefined
                }
                onSelect={() => {
                  onSelect(option.value);
                  setIsOpen(false);
                }}
              />
            );
          })}
        </Menu>
      )}
    </div>
  );
}

export default RoadmapFilterDropdown;
