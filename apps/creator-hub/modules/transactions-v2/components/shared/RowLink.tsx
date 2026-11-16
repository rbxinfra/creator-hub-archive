import type { FC, ReactNode, SyntheticEvent } from 'react';
import { Link } from '@rbx/foundation-ui';

interface RowLinkProps {
  href: string;
  className: string;
  children: ReactNode;
}

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

const RowLink: FC<RowLinkProps> = ({ href, className, children }) => (
  <Link
    href={href}
    target='_blank'
    rel='noopener noreferrer'
    variant='Inline'
    color='Standard'
    underline='always'
    isExternal={false}
    onKeyDown={stopPropagation}
    onClick={stopPropagation}
    className={`${className} [text-underline-offset:auto] [text-underline-position:from-font]`}>
    {children}
  </Link>
);

export default RowLink;
