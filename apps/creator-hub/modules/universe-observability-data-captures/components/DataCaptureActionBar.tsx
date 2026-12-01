import type { FC, ReactNode } from 'react';
import { createPortal } from 'react-dom';

type DataCaptureActionBarProps = {
  actionBarContainer: HTMLElement | null;
  children: ReactNode;
  /** Shown under the buttons. Used for a save error that is not tied to a field. */
  error?: string;
};

const DataCaptureActionBar: FC<DataCaptureActionBarProps> = ({
  actionBarContainer,
  children,
  error,
}) => {
  const bar = (
    <div className='flex flex-col gap-small bg-none'>
      <div className='flex flex-row gap-small'>{children}</div>
      {error === undefined ? null : (
        <p role='alert' className='text-body-medium content-system-alert margin-none'>
          {error}
        </p>
      )}
    </div>
  );
  if (actionBarContainer === null) {
    return bar;
  }
  return createPortal(bar, actionBarContainer);
};

export default DataCaptureActionBar;
