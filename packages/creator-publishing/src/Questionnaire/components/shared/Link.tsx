import type { FunctionComponent, PropsWithChildren } from 'react';
import React from 'react';
import type { TLinkProps as TUILinkProps } from '@rbx/ui';
import { Link as UILink } from '@rbx/ui';

/**
 * Replacement for creator-hub's `CreatorDashboardLink` (which wrapped `next/link` for in-dashboard
 * routing). The questionnaire only uses `Link` for external policy links (`target='_blank'`), so a
 * plain `@rbx/ui` anchor with an `href` is sufficient and avoids coupling the package to a host's
 * router.
 */
export type LinkProps = TUILinkProps & {
  href?: string;
};

const Link: FunctionComponent<PropsWithChildren<LinkProps>> = ({ href, ...props }) => (
  <UILink href={href ?? '/'} {...props} />
);

export default Link;
