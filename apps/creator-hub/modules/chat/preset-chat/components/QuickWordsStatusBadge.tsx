import type { FunctionComponent } from 'react';
import { StatusBadge } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { PresetRejectionReason, PresetStatus } from '../types';
import { chooseNotApprovedLabel, getRejectionReasonTranslationKey } from '../utils/rejectionReason';

type QuickWordsStatusBadgeProps = {
  status: PresetStatus;
  isSystemStatus?: boolean;
  overrideStatus?: PresetStatus;
  rejectionReason?: PresetRejectionReason;
};

const QuickWordsStatusBadge: FunctionComponent<QuickWordsStatusBadgeProps> = ({
  status,
  isSystemStatus,
  overrideStatus,
  rejectionReason,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);
  const effectiveStatus = overrideStatus ?? status;
  const reasonLabel = rejectionReason
    ? translate(getRejectionReasonTranslationKey(rejectionReason))
    : '';
  const notApprovedLabel = chooseNotApprovedLabel(
    translate('Status.NotApproved'),
    reasonLabel,
    reasonLabel ? translate('Status.NotApprovedWithReason', { reason: reasonLabel }) : '',
  );

  switch (effectiveStatus) {
    case 'APPROVED':
    case 'ROBLOX_DEFAULT':
      return (
        <StatusBadge
          size='Small'
          variant='Success'
          label={isSystemStatus ? translate('Status.Published') : translate('Status.Approved')}
        />
      );
    case 'FAILED_PUBLISH':
      return <StatusBadge size='Small' variant='Alert' label={notApprovedLabel} />;
    case 'PUBLISHING':
      return <StatusBadge size='Small' variant='Standard' label={translate('Status.Pending')} />;
    case 'INELIGIBLE':
    case 'REVOKED_SAFETY':
      return <StatusBadge size='Small' variant='Alert' label={notApprovedLabel} />;
    case 'FAILED_PIPELINE':
    case 'DRAFT':
    default:
      return <StatusBadge size='Small' variant='Standard' label={translate('Status.Draft')} />;
  }
};

export default QuickWordsStatusBadge;
