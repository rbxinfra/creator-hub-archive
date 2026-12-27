import type { FunctionComponent } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

interface BadgeOnlyLicenseDetailsProps {
  licenseName: string;
}

/** Replaces the license tile and terms for badge-only agreements, whose license is hidden. */
const BadgeOnlyLicenseDetails: FunctionComponent<BadgeOnlyLicenseDetailsProps> = ({
  licenseName,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <div data-testid='badge-only-license-details' className='flex flex-col gap-xsmall'>
      <span className='text-title-medium content-emphasis'>{licenseName}</span>
      <span className='text-body-medium content-default'>
        {tPendingTranslation(
          "This is a badge-only agreement. You won't see earnings analytics for it.",
          'Explains that a badge-only agreement has no earnings analytics',
          translationKey('Description.BadgeOnlyLicense', TranslationNamespace.Licenses),
        )}
      </span>
    </div>
  );
};

export default BadgeOnlyLicenseDetails;
