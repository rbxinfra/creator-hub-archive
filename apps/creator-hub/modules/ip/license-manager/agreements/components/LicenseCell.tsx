import type { FunctionComponent } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes, AssetThumbnailSize } from '@rbx/thumbnails';
import { Typography } from '@rbx/ui';
import useSharedAgreementRowStyles from './SharedAgreementRow.styles';

interface LicenseCellProps {
  /** Undefined for badge-only licenses, which have no listing artwork. */
  thumbnailAssetId?: number;
  licenseName: string;
}

/**
 * Two column grid with a thumbnail first (a badge icon tile for badge-only licenses), and
 * license name in the second column.
 */
const LicenseCell: FunctionComponent<LicenseCellProps> = ({ thumbnailAssetId, licenseName }) => {
  const { translate } = useTranslation();
  const {
    classes: { thumbnailContainer, twoColumnGrid, thumbnailImage, truncateTwoLines },
  } = useSharedAgreementRowStyles();

  return (
    <div className={twoColumnGrid}>
      {thumbnailAssetId === undefined ? (
        <div className='flex items-center justify-center [aspect-ratio:16/9] radius-small bg-shift-200 content-muted'>
          <Icon name='icon-regular-circle-star' size='Small' />
        </div>
      ) : (
        <Thumbnail2d
          targetId={thumbnailAssetId}
          type={ThumbnailTypes.assetThumbnail}
          containerClass={thumbnailContainer}
          imgClassName={thumbnailImage}
          alt={translate('Label.ListingThumbnail')}
          size={AssetThumbnailSize._256x144}
        />
      )}
      <div>
        <Typography variant='body2' color='primary' className={truncateTwoLines}>
          {licenseName}
        </Typography>
      </div>
    </div>
  );
};

export default LicenseCell;
