import type { FunctionComponent } from 'react';
import { Link } from '@rbx/foundation-ui';
import CreatorThumbnailContainer from '@modules/miscellaneous/common/containers/CreatorThumbnailContainer';
import { getCreatorUrl } from '@modules/miscellaneous/urls/www';
import type { AgreementCreator } from '../utils/agreementCreator';

interface AgreementCreatorLinkProps {
  creator?: AgreementCreator;
}

const AgreementCreatorLink: FunctionComponent<AgreementCreatorLinkProps> = ({ creator }) => {
  if (creator?.creatorType == null) {
    return null;
  }

  return (
    <Link
      href={getCreatorUrl(creator.creatorType, creator.creatorId)}
      target='_blank'
      rel='noopener noreferrer'
      isExternal={false}
      underline='hover'
      title={creator.creatorName}
      aria-label={creator.creatorName}
      className='inline-flex items-center gap-xsmall content-emphasis'>
      <CreatorThumbnailContainer className='size-400' creator={creator} />
      <span>{creator.creatorName}</span>
    </Link>
  );
};

export default AgreementCreatorLink;
