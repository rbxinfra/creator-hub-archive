import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { DisabledActionTooltipLink } from '../../components/DisabledActionTooltip';
import type { MatchRowActionDescriptor } from '../components/MatchRowActions';
import type { UnifiedMatchesSelectionItem } from '../selection/types';

interface UseRowLicensingActionOptions {
  accountDisabledReason?: string;
  accountDisabledReasonLink?: DisabledActionTooltipLink;
  requiresLicensingTarget: boolean;
  onAction?: (selection: UnifiedMatchesSelectionItem) => void;
}

const useRowLicensingAction = ({
  accountDisabledReason,
  accountDisabledReasonLink,
  requiresLicensingTarget,
  onAction,
}: UseRowLicensingActionOptions) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const offerLicenseLabel = translate('Action.OfferLicense');
  const ineligibleLabel = tPendingTranslation(
    'This match can’t receive a license offer.',
    'Explanation shown when one Unified Matches result cannot receive a license offer.',
    translationKey('Error.RowLicensingIneligible', TranslationNamespace.AgreementsManager),
  );

  return useCallback(
    (selection?: UnifiedMatchesSelectionItem): MatchRowActionDescriptor => {
      const isTargetMissing = requiresLicensingTarget && !selection?.licensingTarget;
      const disabledReason =
        accountDisabledReason ??
        (!selection?.isLicensingEligible || !selection.ipFamilyId || isTargetMissing
          ? ineligibleLabel
          : undefined);

      return {
        id: 'licensing',
        label: offerLicenseLabel,
        variant: 'Emphasis',
        onClick: () => {
          if (!disabledReason && selection) {
            onAction?.(selection);
          }
        },
        disabledReason,
        disabledReasonLink: accountDisabledReason ? accountDisabledReasonLink : undefined,
      };
    },
    [
      accountDisabledReason,
      accountDisabledReasonLink,
      ineligibleLabel,
      offerLicenseLabel,
      onAction,
      requiresLicensingTarget,
    ],
  );
};

export default useRowLicensingAction;
