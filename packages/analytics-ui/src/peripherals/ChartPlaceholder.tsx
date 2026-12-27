import type { FC, ReactElement } from 'react';
import React from 'react';
import { Icon, ProgressCircle } from '@rbx/foundation-ui';
import ChartAbnormalStatus from './ChartAbnormalStatus';

export type ChartPlaceholderProps = {
  status: ChartAbnormalStatus;
  description?: string;
  secondaryDescription?: string;
  /** The loading spinner's accessible name when it has no visible `description`. */
  loadingLabel?: string;
};

const StatusIconClassName = 'content-default';

const statusIcon = (status: ChartAbnormalStatus): ReactElement | null => {
  switch (status) {
    case ChartAbnormalStatus.NoData:
      return (
        <Icon name='icon-regular-circle-question' size='XXLarge' className={StatusIconClassName} />
      );
    case ChartAbnormalStatus.Error:
      return <Icon name='icon-regular-circle-x' size='XXLarge' className={StatusIconClassName} />;
    case ChartAbnormalStatus.NoAccess:
      return <Icon name='icon-filled-lock-closed' size='XXLarge' className={StatusIconClassName} />;
    case ChartAbnormalStatus.Loading:
      return null;
    default:
      return null;
  }
};

const ChartPlaceholder: FC<ChartPlaceholderProps> = ({
  status,
  description,
  secondaryDescription,
  loadingLabel,
}) => {
  const isLoading = status === ChartAbnormalStatus.Loading;

  return (
    // The overlay sits on top of a still-mounted chart. Let pointer events
    // fall through so hover tooltips / clicks reach the chart underneath.
    <div className='absolute top-[0px] left-[0px] grid place-items-center width-full height-full text-align-x-center pointer-events-none'>
      {/* Re-enable pointer events on just the message block so the text stays
          selectable while the rest of the overlay remains pass-through. */}
      <div className='flex flex-col items-center gap-small pointer-events-auto'>
        {isLoading ? (
          <ProgressCircle
            ariaLabel={description ?? loadingLabel ?? ''}
            size='Medium'
            variant='Indeterminate'
          />
        ) : null}
        {statusIcon(status)}
        <span className='block text-title-large content-emphasis'>{description}</span>
        <span className='block text-body-medium content-emphasis'>{secondaryDescription}</span>
      </div>
    </div>
  );
};

export default ChartPlaceholder;
