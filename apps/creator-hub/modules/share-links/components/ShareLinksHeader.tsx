import type { FunctionComponent, ReactElement, ReactNode } from 'react';
import { clsx } from '@rbx/foundation-ui';

type TShareLinksHeaderProps = {
  chips?: ReactElement;
  actions?: ReactNode;
  className?: string;
};

const ShareLinksHeader: FunctionComponent<TShareLinksHeaderProps> = ({
  chips,
  actions,
  className,
}) => (
  <div className={clsx('flex wrap items-center justify-between gap-medium width-full', className)}>
    {chips}
    {actions && <div className='flex items-center gap-small margin-left-auto'>{actions}</div>}
  </div>
);

export default ShareLinksHeader;
