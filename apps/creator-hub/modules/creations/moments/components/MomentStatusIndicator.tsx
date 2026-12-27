import type { FC, ReactNode } from 'react';

type MomentStatusIndicatorProps = {
  label: ReactNode;
  /** Foundation background class for the status dot, such as `bg-system-success`. */
  dotClassName: string;
};

const MomentStatusIndicator: FC<MomentStatusIndicatorProps> = ({ label, dotClassName }) => {
  return (
    <span className='inline-flex items-center gap-xsmall'>
      <span
        aria-hidden
        className={`size-[8px] radius-circle shrink-0 ${dotClassName}`}
        data-testid='moment-status-dot'
      />
      <span>{label}</span>
    </span>
  );
};

export default MomentStatusIndicator;
