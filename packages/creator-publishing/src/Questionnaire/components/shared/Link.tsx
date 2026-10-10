import type { AnchorHTMLAttributes, FunctionComponent, PropsWithChildren } from 'react';
import React from 'react';
import { Link as FoundationLink } from '@rbx/foundation-ui';
import type { TLinkColor, TLinkSize, TLinkUnderline, TLinkVariant } from '@rbx/foundation-ui';

/**
 * Replacement for creator-hub's `CreatorDashboardLink` (which wrapped `next/link` for in-dashboard
 * routing). The questionnaire only uses `Link` for external policy links (`target='_blank'`), so a
 * plain Foundation anchor with an `href` is sufficient and avoids coupling the package to a host's
 * router. Inline links inherit the surrounding typography, matching the legacy behavior.
 */
export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'color'> & {
  href?: string;
  color?: TLinkColor;
  size?: TLinkSize;
  underline?: TLinkUnderline;
  variant?: TLinkVariant;
  isExternal?: boolean;
};

const Link: FunctionComponent<PropsWithChildren<LinkProps>> = ({
  href,
  variant = 'Inline',
  color = 'Standard',
  isExternal = false,
  className,
  ...props
}) => (
  <FoundationLink
    as='a'
    href={href ?? '/'}
    variant={variant}
    color={color}
    isExternal={isExternal}
    className={className ? `!content-default ${className}` : '!content-default'}
    {...props}
  />
);

export default Link;
