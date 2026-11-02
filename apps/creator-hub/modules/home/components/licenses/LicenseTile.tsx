import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import Link from 'next/link';
import { AssetThumbnailSize, ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import { useVisibleImpression } from '@modules/licenses/hooks/useVisibleImpression';
import { EXPLORE_LISTING_DETAILS_WITH_ATTRIBUTION } from '@modules/licenses/urls';
import {
  HOME_LICENSE_DISCOVERY_CLICKED_EVENT,
  HOME_LICENSE_DISCOVERY_IMPRESSION_EVENT,
  HOME_LICENSE_DISCOVERY_SUB_SOURCE,
  HOME_LICENSES_ATTRIBUTION,
} from '../../constants/licenseConstants';
import type { THomeLicense } from '../../hooks/useHomeLicenses';
import {
  captureHomepageEvent,
  captureHomepageView,
  EHomepageSection,
} from '../../utils/eventUtils';

type TLicenseTileProps = {
  license: THomeLicense;
  /** Zero-based, matching the Creator Store swimlane. */
  pagePosition: number;
  requestId: string;
};

const LicenseTile: FunctionComponent<TLicenseTileProps> = ({
  license,
  pagePosition,
  requestId,
}) => {
  const { licenseId, listingId, listingName, thumbnailAssetId } = license;
  const getEventParams = useCallback(
    () => ({
      licenseId: licenseId ?? '',
      listingId,
      pagePosition: String(pagePosition),
      requestId,
      subSource: HOME_LICENSE_DISCOVERY_SUB_SOURCE,
    }),
    [licenseId, listingId, pagePosition, requestId],
  );
  const tileRef = useVisibleImpression<HTMLAnchorElement>(
    useCallback(() => {
      captureHomepageView(HOME_LICENSE_DISCOVERY_IMPRESSION_EVENT, EHomepageSection.Licenses, {
        ...getEventParams(),
        impressionTarget: 'tile',
      });
    }, [getEventParams]),
  );

  return (
    <Link
      ref={tileRef}
      className='block [width:250px] radius-medium content-emphasis no-underline focus-visible:outline-focus'
      data-testid={`home-license-tile-${listingId}`}
      href={EXPLORE_LISTING_DETAILS_WITH_ATTRIBUTION(listingId, HOME_LICENSES_ATTRIBUTION)}
      onClick={() => {
        captureHomepageEvent(HOME_LICENSE_DISCOVERY_CLICKED_EVENT, EHomepageSection.Licenses, {
          ...getEventParams(),
          clickTarget: 'tile',
        });
      }}>
      <div className='flex flex-col gap-small'>
        <div className='aspect-16-9 relative width-full radius-medium bg-surface-200 clip'>
          {thumbnailAssetId != null && (
            <Thumbnail2d
              alt=''
              containerClass='static size-full'
              imgClassName='size-full [object-fit:cover]'
              includeBackground={false}
              returnPolicy={ReturnPolicy.PlaceHolder}
              // oxlint-disable-next-line no-underscore-dangle -- Swagger generated enum has underscore
              size={AssetThumbnailSize._768x432}
              targetId={thumbnailAssetId}
              type={ThumbnailTypes.assetThumbnail}
            />
          )}
        </div>
        <span className='text-body-medium content-emphasis text-no-wrap text-truncate-end'>
          {listingName}
        </span>
      </div>
    </Link>
  );
};

export default LicenseTile;
