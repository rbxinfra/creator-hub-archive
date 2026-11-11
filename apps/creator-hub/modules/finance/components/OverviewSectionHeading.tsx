import type { FunctionComponent } from 'react';
import NextLink from 'next/link';
import { Icon, Link } from '@rbx/foundation-ui';

type OverviewSectionHeadingProps = {
  href: string;
  title: string;
  onClick?: () => void;
};

const OverviewSectionHeading: FunctionComponent<OverviewSectionHeadingProps> = ({
  href,
  title,
  onClick,
}) => (
  <h2 className='margin-none self-start'>
    <Link asChild color='Emphasis' underline='none'>
      <NextLink
        href={href}
        className='inline-flex items-center gap-small text-heading-small'
        onClick={onClick}>
        {title}
        <Icon name='icon-regular-chevron-large-right' size='Medium' aria-hidden='true' />
      </NextLink>
    </Link>
  </h2>
);

export default OverviewSectionHeading;
