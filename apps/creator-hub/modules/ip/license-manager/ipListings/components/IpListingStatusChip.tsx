import React from 'react';
import { ListingStatus } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { AccessTimeIcon, ErrorOutlineOutlinedIcon, Tooltip } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import StatusLabel from '../../../components/StatusLabel';

interface Props {
  status: ListingStatus | undefined;
  isPublic?: boolean;
  isArchived?: boolean;
}

/**
 * Chip showing the status of a IP listing
 */
const IpListingStatusChip: React.FC<Props> = ({ status, isPublic, isArchived }) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);

  if (isArchived || status === ListingStatus.Archived) {
    return <StatusLabel icon={undefined} text={translate('Label.Archived')} variant='default' />;
  }

  if (!status) {
    return null;
  }

  if (status === ListingStatus.Rejected) {
    return (
      <StatusLabel
        icon={<ErrorOutlineOutlinedIcon color='error' fontSize='inherit' />}
        text={translate('Label.Rejected')}
        variant='error'
      />
    );
  }

  if (status === ListingStatus.Pending) {
    const pendingText = isPublic
      ? translate('Label.PublicPendingReview')
      : translate('Label.PrivatePendingReview');

    return (
      <Tooltip title={translate('Description.PendingReview')} arrow>
        <span>
          <StatusLabel
            icon={<AccessTimeIcon color='warning' fontSize='inherit' />}
            text={pendingText}
            variant='default'
          />
        </span>
      </Tooltip>
    );
  }

  if (status === ListingStatus.Approved) {
    const approvedText = isPublic ? translate('Label.Public') : translate('Label.Private');
    const approvedTooltipText = isPublic
      ? tPendingTranslation(
          'This listing is public because you have one or more licenses that are public; creators will be able to discover this listing and in our license catalog',
          'Tooltip on shown on "Public" status for a License Listing',
          translationKey(
            'Description.LicenseListingPublic',
            TranslationNamespace.AgreementsManager,
          ),
        )
      : tPendingTranslation(
          'This listing is private and is not visible in our license catalog; to make this listing public, please add one or more public licenses to this listing',
          'Tooltip shown on Private License Listings',
          translationKey(
            'Description.LicenseListingPrivate',
            TranslationNamespace.AgreementsManager,
          ),
        );

    const variant = isPublic ? 'success' : 'default';

    return (
      <Tooltip title={approvedTooltipText} arrow>
        <span>
          <StatusLabel icon={undefined} text={approvedText} variant={variant} />
        </span>
      </Tooltip>
    );
  }

  return <StatusLabel icon={undefined} text={translate('Label.Unknown')} variant='default' />;
};

export default IpListingStatusChip;
