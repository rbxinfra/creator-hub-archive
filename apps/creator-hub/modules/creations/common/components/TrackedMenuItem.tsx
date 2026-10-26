import type { ReactNode } from 'react';
import NextLink from 'next/link';
import { MenuItem } from '@rbx/foundation-ui';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';

export interface TrackedMenuItemProps {
  itemKey: string;
  title: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  trailing?: ReactNode;
  className?: string;
  value?: string;
  'data-testid'?: string;
}

const TrackedMenuItem = ({
  itemKey,
  title,
  onClick,
  href,
  value,
  ...rest
}: TrackedMenuItemProps) => {
  const handleSelect = () => {
    unifiedLoggerClient.logClickEvent({ eventName: `clickContextMenuItem.${itemKey}` });
    onClick?.();
  };

  if (href && !rest.disabled) {
    return (
      <MenuItem value={value ?? itemKey} title={title} onSelect={handleSelect} asChild {...rest}>
        <NextLink href={href} className='no-underline' />
      </MenuItem>
    );
  }

  return <MenuItem value={value ?? itemKey} title={title} onSelect={handleSelect} {...rest} />;
};

export default TrackedMenuItem;
