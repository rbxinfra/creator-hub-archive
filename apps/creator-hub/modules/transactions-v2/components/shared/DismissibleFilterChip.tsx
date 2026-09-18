import type { FC, ReactNode } from 'react';
import { Chip, Icon } from '@rbx/foundation-ui';

const RemoveIcon = <Icon name='icon-filled-circle-x' size='Medium' />;
const SoftRemoveIcon = <Icon name='icon-regular-x' size='Small' className='content-muted' />;
const SoftChipClassName =
  'flex items-center cursor-pointer stroke-none outline-none [appearance:none] radius-circle height-800 padding-left-medium padding-right-medium text-label-medium bg-shift-300 content-action-utility';

export type FilterChipAppearance = 'standard' | 'soft';

export interface DismissibleFilterChipProps {
  text: ReactNode;
  ariaLabel: string;
  onRemove: () => void;
  appearance?: FilterChipAppearance;
}

const DismissibleFilterChip: FC<DismissibleFilterChipProps> = ({
  text,
  ariaLabel,
  onRemove,
  appearance = 'standard',
}) => {
  if (appearance === 'standard' && typeof text === 'string') {
    return (
      <Chip
        text={text}
        size='Medium'
        variant='Standard'
        trailingIconNode={RemoveIcon}
        isChecked={false}
        onCheckedChange={onRemove}
        aria-label={ariaLabel}
      />
    );
  }

  return (
    <>
      {/* oxlint-disable-next-line react/forbid-elements -- Foundation Button adds state-layer markup and styles that break the source chip visual contract. */}
      <button type='button' aria-label={ariaLabel} onClick={onRemove} className={SoftChipClassName}>
        <span className='padding-y-xsmall padding-right-small text-no-wrap text-truncate-end'>
          {text}
        </span>
        {appearance === 'soft' ? SoftRemoveIcon : RemoveIcon}
      </button>
    </>
  );
};

export default DismissibleFilterChip;
