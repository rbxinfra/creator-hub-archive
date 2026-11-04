import type { FC, ReactNode } from 'react';
import { createPortal } from 'react-dom';

type DataCaptureActionBarProps = {
  actionBarContainer: HTMLElement | null;
  children: ReactNode;
};

const DataCaptureActionBar: FC<DataCaptureActionBarProps> = ({ actionBarContainer, children }) => {
  const bar = <div className='flex flex-row gap-small bg-none'>{children}</div>;
  if (actionBarContainer === null) {
    return bar;
  }
  return createPortal(bar, actionBarContainer);
};

export default DataCaptureActionBar;
