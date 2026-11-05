import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import { ROBLOX_COMMUNITY_STANDARDS } from '../constants/links';
import Link from './shared/Link';

export interface GuidanceViolatingWarningProps {
  className?: string;
}

/** The guidance panel's warning for answers that violate the community standards. */
const GuidanceViolatingWarning: FunctionComponent<GuidanceViolatingWarningProps> = ({
  className,
}) => {
  const { translateHTML } = useTranslation();

  return (
    <span className={className}>
      {translateHTML('Description.GuidanceViolatingWarning', [
        {
          opening: 'warningBoldStart',
          closing: 'warningBoldEnd',
          content(chunks: ReactNode) {
            return <b>{chunks}</b>;
          },
        },
        {
          opening: 'communityStandardsLinkStart',
          closing: 'communityStandardsLinkEnd',
          content(chunks: ReactNode) {
            return (
              <Link href={ROBLOX_COMMUNITY_STANDARDS} target='_blank'>
                {chunks}
              </Link>
            );
          },
        },
      ])}
    </span>
  );
};

export default GuidanceViolatingWarning;
