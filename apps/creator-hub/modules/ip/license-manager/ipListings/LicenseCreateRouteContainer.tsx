import type { FunctionComponent } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { enableV2LicenseCreation } from '@generated/flags/contentLicensing';
import { PageLoading } from '@modules/miscellaneous/components';
import LicenseOfferingCreateContainer from '../licenseOfferings/containers/LicenseOfferingCreateContainer';
import LicenseCreateContainer from './LicenseCreateContainer';

/**
 * Shows the license offering wizard when the V2 flag is on, otherwise the legacy license form.
 * The wizard does not support copying a license yet, so Copy License (`copyFrom`) always uses the legacy form.
 */
const LicenseCreateRouteContainer: FunctionComponent = () => {
  const router = useRouter();
  const { ready, value: isWizardEnabled } = useFlag(enableV2LicenseCreation);

  if (!ready) {
    return <PageLoading />;
  }

  const isCopyingLicense = router.query.copyFrom !== undefined;
  if (isWizardEnabled && !isCopyingLicense) {
    return <LicenseOfferingCreateContainer />;
  }

  return <LicenseCreateContainer />;
};

export default LicenseCreateRouteContainer;
