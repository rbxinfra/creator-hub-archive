import type { FunctionComponent } from 'react';
import type { AgreementStatus, BadgeContentType } from '@rbx/client-content-licensing-api/v1';
import { getContentBadges, listsAgreementBadges } from '../contentBadges';
import { useGetContentBadgesByAgreement } from '../hooks/useGetContentBadgesByAgreement';
import ContentThumbnailBadge from './ContentThumbnailBadge';

interface ContentBadgeOverlayProps {
  agreementId: string;
  agreementStatus: AgreementStatus;
  contentType: BadgeContentType;
  contentId: string;
}

/**
 * Badge at the top left of one piece of content's thumbnail. Fills its parent, so the parent must
 * be positioned over the thumbnail.
 */
const ContentBadgeOverlay: FunctionComponent<ContentBadgeOverlayProps> = ({
  agreementId,
  agreementStatus,
  contentType,
  contentId,
}) => {
  const showsBadges = listsAgreementBadges(agreementStatus);
  const badgesQuery = useGetContentBadgesByAgreement({ agreementId, enabled: showsBadges });

  if (!showsBadges || !badgesQuery.isSuccess) {
    return null;
  }

  const badges = getContentBadges(badgesQuery.data, contentType, contentId);
  if (badges.length === 0) {
    return null;
  }

  return (
    <div className='absolute inset-[0] flex items-start padding-small [pointer-events:none]'>
      <div className='flex wrap gap-xsmall'>
        {badges.map((badge) => (
          <ContentThumbnailBadge key={badge} badge={badge} />
        ))}
      </div>
    </div>
  );
};

export default ContentBadgeOverlay;
