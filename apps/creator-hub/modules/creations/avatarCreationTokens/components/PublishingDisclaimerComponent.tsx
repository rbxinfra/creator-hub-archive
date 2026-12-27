import type { FC } from 'react';
import React from 'react';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  MARKETPLACE_POLICY,
  ROBLOX_COMMUNITY_STANDARDS,
} from '@modules/miscellaneous/common/constants/linkConstants';

const marketplacePolicyLink = {
  opening: 'policyLinkStart',
  closing: 'policyLinkEnd',
  content: function PolicyLinkContent(chunks: React.ReactNode) {
    return (
      <Link
        href={MARKETPLACE_POLICY}
        target='_blank'
        variant='Inline'
        underline='always'
        isExternal={false}>
        {chunks}
      </Link>
    );
  },
};

const communityStandardsLink = {
  opening: 'standardsLinkStart',
  closing: 'standardsLinkEnd',
  content: function StandardsLinkContent(chunks: React.ReactNode) {
    return (
      <Link
        href={ROBLOX_COMMUNITY_STANDARDS}
        target='_blank'
        variant='Inline'
        underline='always'
        isExternal={false}>
        {chunks}
      </Link>
    );
  },
};

const PublishingDisclaimerComponent: FC = () => {
  const { translateHTML } = useTranslation();

  return (
    <div className='text-body-medium content-muted margin-top-medium'>
      {translateHTML('Message.PolicyDisclaimer', [marketplacePolicyLink, communityStandardsLink], {
        lineBreak: <br />,
      })}
    </div>
  );
};

export default PublishingDisclaimerComponent;
