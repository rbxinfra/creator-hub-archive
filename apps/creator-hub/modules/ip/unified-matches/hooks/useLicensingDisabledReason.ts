import { UserRoleEnum } from '@rbx/client-rights/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../../components/AccountProvider';
import { ROBLOX_CREATOR_DOCS_IP_LICENSING_GET_STARTED_HREF } from '../../license-manager/urls';
import {
  UnifiedMatchesActionDisabledReason,
  type UnifiedMatchesActionAvailability,
} from '../selection/types';

const useLicensingDisabledReason = (licensingAvailability: UnifiedMatchesActionAvailability) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { features, user } = useCurrentAccountContext();

  let accountDisabledReason: string | undefined;
  let accountDisabledReasonLink: { href: string; label: string } | undefined;
  if (!features?.enableAgreements) {
    accountDisabledReason = tPendingTranslation(
      'This account isn’t set up for IP licensing.',
      'Reason license offers are unavailable for an account without IP licensing.',
      translationKey(
        'Error.UnifiedMatches.AccountNotEnabledForLicensing',
        TranslationNamespace.AgreementsManager,
      ),
    );
    accountDisabledReasonLink = {
      href: ROBLOX_CREATOR_DOCS_IP_LICENSING_GET_STARTED_HREF,
      label: tPendingTranslation(
        'View details',
        'Action that opens additional details about the current item or topic.',
        translationKey('Action.ViewDetails', TranslationNamespace.AgreementsManager),
      ),
    };
  } else if (user?.role === UserRoleEnum.Viewer) {
    accountDisabledReason = tPendingTranslation(
      'You need Editor access to offer licenses.',
      'Reason license offers are unavailable to an Account Viewer.',
      translationKey(
        'Error.UnifiedMatches.EditorAccessRequiredForLicensing',
        TranslationNamespace.AgreementsManager,
      ),
    );
  }

  let availabilityDisabledReason: string | undefined;
  switch (licensingAvailability.disabledReason) {
    case UnifiedMatchesActionDisabledReason.SelectionLimitExceeded:
      availabilityDisabledReason = tPendingTranslation(
        'You can offer licenses to up to 10 matches at a time.',
        'License offer limit shown when more than 10 matches are selected.',
        translationKey(
          'Error.UnifiedMatches.LicensingSelectionLimit',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.ContainsIneligibleItems:
      availabilityDisabledReason = tPendingTranslation(
        'One or more selected matches cannot receive a license offer.',
        'Reason bulk licensing is unavailable when a selected match is not eligible.',
        translationKey('Error.LicensingIneligible', TranslationNamespace.AgreementsManager),
      );
      break;
    case UnifiedMatchesActionDisabledReason.MissingIpFamily:
      availabilityDisabledReason = tPendingTranslation(
        'Every selected match must belong to an IP Family.',
        'Reason bulk licensing is unavailable when a selected match has no IP Family.',
        translationKey(
          'Error.UnifiedMatches.MissingIpFamily',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.MixedIpFamilies:
      availabilityDisabledReason = tPendingTranslation(
        'You can offer licenses to matches from one IP Family at a time.',
        'License offer limit shown when selected matches use different IP Families.',
        translationKey(
          'Error.UnifiedMatches.MixedIpFamilies',
          TranslationNamespace.AgreementsManager,
        ),
      );
      break;
    case UnifiedMatchesActionDisabledReason.NoSelection:
    case undefined:
      break;
  }
  return {
    accountDisabledReason,
    accountDisabledReasonLink,
    availabilityDisabledReason,
    disabledReason: accountDisabledReason ?? availabilityDisabledReason,
    disabledReasonLink: accountDisabledReason ? accountDisabledReasonLink : undefined,
  };
};

export default useLicensingDisabledReason;
