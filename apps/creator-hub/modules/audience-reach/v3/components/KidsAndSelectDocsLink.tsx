import type { ReactNode } from 'react';
import { Link } from '@rbx/foundation-ui';
import { docs } from '@modules/miscellaneous/urls/creatorHub';

const KidsAndSelectDocsLink = (chunks: ReactNode) => (
  <Link
    href={docs.getKidsAndSelectPublishingUrl()}
    target='_blank'
    rel='noopener noreferrer'
    variant='Inline'
    underline='always'
    isExternal={false}>
    {chunks}
  </Link>
);

export default KidsAndSelectDocsLink;
