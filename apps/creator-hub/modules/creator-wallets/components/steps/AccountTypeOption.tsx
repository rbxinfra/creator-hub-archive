import { type KeyboardEvent, useId } from 'react';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Badge, Icon } from '@rbx/foundation-ui';

interface AccountTypeOptionProps {
  label: string;
  description: string;
  badgeLabel: string;
  icon: TTailwindIconClass;
  isSelected: boolean;
  /** Unavailable account types stay selectable but show a neutral badge. */
  isAvailable?: boolean;
  onSelect: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
}

const AccountTypeOption = ({
  label,
  description,
  badgeLabel,
  icon,
  isSelected,
  isAvailable = true,
  onSelect,
  onKeyDown,
}: AccountTypeOptionProps) => {
  const labelId = useId();
  const descriptionId = useId();
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      onSelect();
      return;
    }
    onKeyDown?.(event);
  };
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Foundation OptionSelector and Radio can't render this card layout, and native inputs are blocked.
      role='radio'
      aria-checked={isSelected}
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      tabIndex={isSelected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      className={`flex gap-xlarge padding-xlarge radius-large stroke-standard bg-shift-100 cursor-pointer min-height-[calc(var(--size-2500)*2)] focus-visible:outline-focus ${isSelected ? 'stroke-system-contrast' : '[border-color:transparent]'}`}>
      <div className='flex flex-col justify-between gap-large fill min-width-0'>
        <Badge
          variant={isAvailable ? 'Success' : 'Standard'}
          size='Small'
          shape='Box'
          label={badgeLabel}
          className='self-start'
        />
        <div className='flex flex-col gap-small'>
          <span id={labelId} className='text-heading-small content-emphasis'>
            {label}
          </span>
          <span id={descriptionId} className='text-body-medium content-default'>
            {description}
          </span>
        </div>
      </div>
      <div className='flex items-center shrink-0 padding-right-xlarge'>
        <div className='relative flex items-center justify-center size-2500'>
          <div className='absolute inset-[0px] radius-small stroke-thick stroke-emphasis [transform:rotate(-15deg)]' />
          <Icon name={icon} className='!size-1800 content-default' />
        </div>
      </div>
    </div>
  );
};

export default AccountTypeOption;
