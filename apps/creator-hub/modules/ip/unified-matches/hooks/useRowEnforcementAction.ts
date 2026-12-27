import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { MatchRowActionDescriptor } from '../components/MatchRowActions';
import type { UnifiedMatchesSelectionItem } from '../selection/types';

interface UseRowEnforcementActionOptions {
  isClaimsAndDisputesEnabled: boolean;
  isAccountVerified: boolean;
  isBlockedByFeatureTimeout: boolean;
  isBlockedByLicensingResults?: boolean;
  onAction: (selection: UnifiedMatchesSelectionItem) => void;
}

const useRowEnforcementAction = ({
  isClaimsAndDisputesEnabled,
  isAccountVerified,
  isBlockedByFeatureTimeout,
  isBlockedByLicensingResults = false,
  onAction,
}: UseRowEnforcementActionOptions) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const claimLabel = tPendingTranslation(
    'Submit claim',
    'Button that starts a claim for one Unified Matches result.',
    translationKey('Action.SubmitClaim', TranslationNamespace.AgreementsManager),
  );
  const removalRequestLabel = tPendingTranslation(
    'Submit removal request',
    'Button that starts a removal request for one Unified Matches result.',
    translationKey('Action.SubmitRemovalRequest', TranslationNamespace.AgreementsManager),
  );
  const actionUnavailableLabel = tPendingTranslation(
    'This action isn’t available yet.',
    'Accessible explanation for why a disabled license-offer or claim action cannot be used yet.',
    translationKey('Error.ActionUnavailable', TranslationNamespace.AgreementsManager),
  );
  const ineligibleLabel = tPendingTranslation(
    'This match isn’t eligible for enforcement.',
    'Explanation shown when one Unified Matches result cannot be submitted for enforcement.',
    translationKey('Error.RowEnforcementIneligible', TranslationNamespace.AgreementsManager),
  );

  return useCallback(
    (selection?: UnifiedMatchesSelectionItem): MatchRowActionDescriptor => {
      const isAccountActionAvailable =
        isAccountVerified && !isBlockedByFeatureTimeout && !isBlockedByLicensingResults;
      const isEligible = selection?.isEnforcementEligible === true;
      const isActionAvailable = isAccountActionAvailable && isEligible;
      const disabledReason = !isAccountActionAvailable
        ? actionUnavailableLabel
        : !isEligible
          ? ineligibleLabel
          : undefined;

      return {
        id: 'enforcement',
        label: isClaimsAndDisputesEnabled ? claimLabel : removalRequestLabel,
        onClick: () => {
          if (isActionAvailable && selection) {
            onAction(selection);
          }
        },
        disabledReason,
      };
    },
    [
      actionUnavailableLabel,
      claimLabel,
      ineligibleLabel,
      isAccountVerified,
      isBlockedByFeatureTimeout,
      isBlockedByLicensingResults,
      isClaimsAndDisputesEnabled,
      onAction,
      removalRequestLabel,
    ],
  );
};

export default useRowEnforcementAction;
