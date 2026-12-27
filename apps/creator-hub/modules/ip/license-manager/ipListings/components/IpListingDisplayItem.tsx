import React from 'react';
import Link from 'next/link';
import type { ListingResponse } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { makeStyles } from '@rbx/ui';
import { ListingItemBase } from '@modules/licenses/components/ListingItem';
import { IP_LISTING_DETAILS_HREF } from '../../urls';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import { isListingArchived } from '../utils/isListingArchived';

const useStyles = makeStyles()(() => ({
  card: {
    // TODO: [future] can/should we migrate this up to ListingItemBase?
    width: 322,
  },
}));

interface Props {
  listing: ListingResponse;
}

/**
 * Displays a IP listing item.
 */
const IpListingDisplayItem: React.FC<Props> = ({ listing }) => {
  const { classes } = useStyles();
  const { translate } = useTranslation();
  const { logEvent } = useLicenseManagerLogger();

  const primaryThumbnail = listing.thumbnailAssetIds?.[0];
  const isArchived = isListingArchived(listing);

  return (
    <Link
      href={IP_LISTING_DETAILS_HREF(listing.id || '')}
      style={{ textDecoration: 'none' }}
      onClick={() =>
        logEvent(LicenseManagerClickEvent.IphListingsGridViewListingClickEvent, {
          listingId: listing.id ?? '',
        })
      }>
      <div className={classes.card}>
        <ListingItemBase listing={listing} thumbnailAssetId={primaryThumbnail} />
        {isArchived && (
          <span
            className='block text-body-small content-muted'
            data-testid='iph-listing-archived-label'>
            {translate('Label.Archived')}
          </span>
        )}
      </div>
    </Link>
  );
};

export default IpListingDisplayItem;
