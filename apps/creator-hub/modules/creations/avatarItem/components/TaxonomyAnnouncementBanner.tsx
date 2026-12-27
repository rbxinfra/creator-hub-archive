import { useCallback } from 'react';
import type { FunctionComponent } from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import { enableTaxonomyAnnouncementBanner } from '@generated/flags/avatarMarketplace';
import GenericVerificationAlert from '../../verification/components/GenericVerificationAlert';

const hasDismissedTaxonomyAnnouncementBannerKey = 'hasDismissedTaxonomyAnnouncementBanner';
const taxonomyDocumentationUrl = 'https://create.roblox.com/docs/marketplace/categories';

const TaxonomyAnnouncementBanner: FunctionComponent = () => {
  const { translate } = useTranslation();
  const { value: isBannerEnabled } = useFlag(enableTaxonomyAnnouncementBanner);

  const [isDismissed, setIsDismissed] = useLocalStorage<true | null>(
    hasDismissedTaxonomyAnnouncementBannerKey,
    null,
  );

  const handleDismiss = useCallback(() => setIsDismissed(true), [setIsDismissed]);

  if (isDismissed || !isBannerEnabled) {
    return null;
  }

  return (
    <div className='padding-top-small'>
      <GenericVerificationAlert
        allowCloseDialog
        onDismiss={handleDismiss}
        linkLabel={translate('Label.LearnMore')}
        externalLink={taxonomyDocumentationUrl}
        severity='info'
        alertTitle={translate('Heading.TaxonomyAnnouncement')}
        alertDescription={translate('Description.TaxonomyAnnouncement')}
      />
    </div>
  );
};

export default TaxonomyAnnouncementBanner;
