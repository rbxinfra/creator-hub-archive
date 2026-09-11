import { useEffect, useState, type FC } from 'react';
import { ThresholdBarColorEnum } from '@rbx/client-core-content-api/v1';
import { Tooltip, TooltipTrigger } from '@rbx/foundation-ui';

interface ContentThresholdBarProps {
  score: number;
  thresholdTrigger: number;
  barColor: ThresholdBarColorEnum;
}

const BarColorClasses: Record<ThresholdBarColorEnum, string> = {
  [ThresholdBarColorEnum.Green]: 'bg-system-success',
  [ThresholdBarColorEnum.Yellow]: 'bg-system-warning',
  [ThresholdBarColorEnum.Muted]: 'bg-system-neutral',
  [ThresholdBarColorEnum.Blue]: 'bg-system-emphasis',
};

// Delay before opening the tooltip so Radix anchors after the percentage-width
// bar (and any surrounding layout) has fully settled on first paint.
const TooltipLayoutSettleDelayMs = 1000;

const ContentThresholdBar: FC<ContentThresholdBarProps> = ({
  score,
  thresholdTrigger,
  barColor,
}) => {
  const percentage = Math.min((score / thresholdTrigger) * 100, 100);

  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  useEffect(() => {
    const handle = setTimeout(() => setIsTooltipOpen(true), TooltipLayoutSettleDelayMs);
    return () => clearTimeout(handle);
  }, []);

  return (
    <div className='gap-xsmall margin-top-medium'>
      <div className='bg-surface-200 radius-small flex width-full height-100'>
        <div
          data-testid='threshold-bar-fill'
          data-color={barColor}
          className={`height-full radius-small ${BarColorClasses[barColor]}`}
          style={{ width: `${percentage}%` }}
        />
        <Tooltip
          open={isTooltipOpen}
          position='top-center'
          title={score >= thresholdTrigger ? `${thresholdTrigger}+` : String(score)}>
          <TooltipTrigger className='margin-none padding-none size-0 stroke-none'>
            <span />
          </TooltipTrigger>
        </Tooltip>
      </div>
      <div className='flex justify-between grow-0 shrink-0 padding-top-small'>
        <span className='text-body-medium'>0</span>
        <span className='text-body-medium'>{thresholdTrigger}</span>
      </div>
    </div>
  );
};

export default ContentThresholdBar;
