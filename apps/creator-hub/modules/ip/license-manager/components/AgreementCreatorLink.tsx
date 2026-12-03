import type { FunctionComponent } from 'react';
import { useFlag } from '@rbx/flags';
import { Link } from '@rbx/foundation-ui';
import { isCreatorVerifiedBadgeEnabled } from '@generated/flags/contentLicensing';
import CreatorThumbnailContainer from '@modules/miscellaneous/common/containers/CreatorThumbnailContainer';
import { getCreatorUrl } from '@modules/miscellaneous/urls/www';
import { useCreatorVerifiedBadgeQuery } from '../hooks/useCreatorVerifiedBadgeQuery';
import type { AgreementCreator } from '../utils/agreementCreator';
import CreatorName from './CreatorName';

interface AgreementCreatorLinkProps {
  creator?: AgreementCreator;
}

const AgreementCreatorLink: FunctionComponent<AgreementCreatorLinkProps> = ({ creator }) => {
  const { ready: isVerifiedBadgeFlagReady, value: isVerifiedBadgeEnabled } = useFlag(
    isCreatorVerifiedBadgeEnabled,
  );
  const verifiedBadgeQuery = useCreatorVerifiedBadgeQuery({
    creatorType: creator?.creatorType,
    creatorId: creator?.creatorId,
    enabled:
      isVerifiedBadgeFlagReady &&
      isVerifiedBadgeEnabled &&
      creator?.creatorType != null &&
      creator.hasVerifiedBadge === undefined,
  });

  if (creator?.creatorType == null) {
    return null;
  }

  // A disabled query can still return cached data for this creator, so an explicit value from the
  // current payload must win over it.
  const hasVerifiedBadge = creator.hasVerifiedBadge ?? verifiedBadgeQuery.data === true;

  return (
    <Link
      href={getCreatorUrl(creator.creatorType, creator.creatorId)}
      target='_blank'
      rel='noopener noreferrer'
      isExternal={false}
      underline='hover'
      title={creator.creatorName}
      className='inline-flex items-center gap-xsmall content-emphasis'>
      <span aria-hidden>
        <CreatorThumbnailContainer className='size-400' creator={creator} />
      </span>
      <CreatorName
        creatorName={creator.creatorName}
        creatorType={creator.creatorType}
        hasVerifiedBadge={hasVerifiedBadge}
      />
    </Link>
  );
};

export default AgreementCreatorLink;
