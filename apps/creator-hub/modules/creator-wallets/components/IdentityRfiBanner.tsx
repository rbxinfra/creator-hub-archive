import { useMemo } from 'react';
import Link from 'next/link';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { RobloxWalletRfiRoute } from '../consts/robloxWalletRoutes';
import { useSanctionsScreening } from '../hooks/useCreatorWalletsApi';
import { isIdentityRfiActionRequired, isIdentityRfiInReview } from '../types/creatorWalletsApi';

interface IdentityRfiBannerProps {
  className?: string;
}

/**
 * Tells a creator whose legal name did not match their verified identity that Financial Platform needs more
 * information, linking to the information request page, or that it is reviewing what they added. Renders nothing
 * unless the creator is being re-screened.
 */
const IdentityRfiBanner = ({ className }: IdentityRfiBannerProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { data } = useSanctionsScreening();
  const screening = data?.sanctionsScreening;
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'We need a bit more information',
        'Alert title shown when the creator must add information to verify their legal name for Roblox Wallet.',
        translationKey('Heading.IdentityRfiNeedsInformation', TranslationNamespace.Wallet),
      ),
      body: tPendingTranslation(
        "We couldn't match your legal name to your verified identity. Add information so we can finish verifying it.",
        'Alert body shown when the legal name of a Roblox Wallet creator did not match their verified identity.',
        translationKey('Description.IdentityRfiRequired', TranslationNamespace.Wallet),
      ),
      addInformation: tPendingTranslation(
        'Add information',
        'Button that opens a request for additional information.',
        translationKey('Action.AddWalletInformation', TranslationNamespace.Wallet),
      ),
      underReview: tPendingTranslation(
        "We're reviewing your information. We'll contact you if we need anything else.",
        'Shown on the legal name row when the submitted information needs a manual review.',
        translationKey('Description.LegalNameUnderReview', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  if (isIdentityRfiInReview(screening)) {
    return (
      <Alert variant='Feedback' severity='Info' hasCloseAffordance={false} className={className}>
        {copy.underReview}
      </Alert>
    );
  }
  if (!isIdentityRfiActionRequired(screening)) {
    return null;
  }
  return (
    <Alert
      variant='Feedback'
      severity='Warning'
      hasCloseAffordance={false}
      className={className}
      primaryActionLabel={copy.addInformation}
      primaryActionLinkTarget={<Link href={RobloxWalletRfiRoute}>{copy.addInformation}</Link>}>
      <span className='flex flex-col'>
        <span className='text-title-medium'>{copy.title}</span>
        <span>{copy.body}</span>
      </span>
    </Alert>
  );
};

export default withTranslation(IdentityRfiBanner, [TranslationNamespace.Wallet]);
