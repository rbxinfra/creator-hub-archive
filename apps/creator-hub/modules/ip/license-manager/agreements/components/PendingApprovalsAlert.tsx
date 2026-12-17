import type { FC } from 'react';
import NextLink from 'next/link';
import { useFlag } from '@rbx/flags';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { enableIpHolderContentApprovals } from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { IPH_APPROVALS_HREF } from '../../urls';
import {
  type AgreementApprovalScope,
  useHasPendingApprovals,
} from '../hooks/useHasPendingApprovals';

const pendingCopyOptions = { fallbackToEnglishWhenMissing: true };

const PendingApprovalsAlert: FC<AgreementApprovalScope> = (scope) => {
  const { ready, value } = useFlag(enableIpHolderContentApprovals);
  const enabled = ready && value;
  const query = useHasPendingApprovals(scope, enabled);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  // This optional notice should never block the agreement or announce an unconfirmed status.
  if (!enabled || query.isPending || query.isError || !query.data) {
    return null;
  }

  return (
    <Alert
      variant='Feedback'
      severity='Info'
      hasCloseAffordance={false}
      primaryActionLabel={tPendingTranslation(
        'Review items',
        'Opens the IP holder approvals page to review pending items.',
        translationKey('Action.ReviewPendingItems', TranslationNamespace.AgreementsManager),
        undefined,
        pendingCopyOptions,
      )}
      primaryActionLinkTarget={<NextLink href={IPH_APPROVALS_HREF} />}>
      {tPendingTranslation(
        'You have items awaiting your approval.',
        'Notice on an IP holder agreement with pending item submissions.',
        translationKey('Message.IphItemsAwaitingApproval', TranslationNamespace.AgreementsManager),
        undefined,
        pendingCopyOptions,
      )}
    </Alert>
  );
};

export default PendingApprovalsAlert;
