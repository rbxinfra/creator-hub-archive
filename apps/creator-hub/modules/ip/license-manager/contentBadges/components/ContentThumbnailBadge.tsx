import type { FunctionComponent } from 'react';
import type { Badge } from '@rbx/client-content-licensing-api/v1';
import { useContentBadgeCopy } from '../hooks/useContentBadgeCopy';

/** Label laid over a content thumbnail. Larger than Foundation's largest Badge, per the mocks. */
const ContentThumbnailBadge: FunctionComponent<{ badge: Badge }> = ({ badge }) => {
  const { labels } = useContentBadgeCopy();
  return (
    <span className='inline-flex items-center height-700 padding-x-medium radius-circle bg-system-contrast content-inverse-emphasis text-label-medium text-no-wrap'>
      {labels[badge]}
    </span>
  );
};

export default ContentThumbnailBadge;
