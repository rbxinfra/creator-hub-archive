import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { isUnifiedMatchesEnabled } from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import LicenseRequestsContainer from './LicenseRequestsContainer';

const LicenseRequestsTitle = () => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);

  return tPendingTranslation(
    'License requests',
    'Page heading for the list of requested game match scans.',
    translationKey('Heading.LicenseRequests', TranslationNamespace.AgreementsManager),
  );
};

export const LicenseRequestsPageTitle = withTranslation(LicenseRequestsTitle, [
  TranslationNamespace.AgreementsManager,
]);

const LicenseRequestsPageContent = () => {
  const { ready, value: isEnabled } = useFlag(isUnifiedMatchesEnabled);

  if (!ready) {
    return <PageLoading />;
  }

  if (!isEnabled) {
    return <PageNotFound />;
  }

  return <LicenseRequestsContainer />;
};

export default LicenseRequestsPageContent;
